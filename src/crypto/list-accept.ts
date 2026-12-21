import { fromBase64Url, toBase64Url, type Bytes } from './bytes'
import type { PhoneKeys } from './keys'
import { bodyOf, compareRank, decodeKeys, listChallenge, rankOf, readList, type AdminPasskey, type ListBody, type MemberList } from './list'
import { verifyPasskeySignature, type PasskeyAssertion } from './passkey'
import { sign, verify } from './sign'

/**
 * Signing a list, and which list a phone takes. The rules (docs/members-design.md sections 3 and 4, findings H7 and H12):
 * - An admin action is signed by the admin phone's key AND by one of the admin's passkeys (hardware keys), both over the same body. The
 *   passkey's challenge is the body's hash. A list missing either is refused. Passkeys are optional (Norman, 2026-12-20): if the list the phone holds
 *   has none, the admin phone's signature is enough; with one or more, an assertion from one of them is needed for every admin action, also to remove the last
 *   one or to add the first. It is always the passkeys of the list the phone holds that count, never the new list's, so nobody can downgrade by listing none.
 * - A list with a higher term was signed by the recovery key, which is in the list the phone has. Nothing else raises the term.
 * - Who signs is decided by the list the phone has now, never by the new list itself: else anyone could sign a list for themselves. Only the
 *   first list (`current` null: a new group, or a phone joining, whose hash it checked out of band) stands on its own admin.
 * - A list is taken only if it ranks higher than the one the phone has (term, version, hash), keeps the group, never lowers the lowest suite, and, at the same term, never lowers
 *   the cutoff or takes a removed phone back. So lists never go back, and phones that see the same lists in any order end with the same one.
 * - The recovery code ranks above everything (Norman, 2026-12-21, review F2): a list at a higher term is exempt from the cutoff check, so it can undo a cutoff that was set far ahead.
 *   It still keeps the group and never lowers the lowest suite. It may not list a phone this phone has removed, unless it names it in `restored` (Norman, 2026-12-21, re-review N1):
 *   a recovery from a device that missed a removal would else put the removed phone back on every phone, quietly.
 */

/** Asks for the admin's lock (`navigator.credentials.get` with this challenge); tests make an assertion of their own. */
export type PasskeySigner = (challenge: Bytes) => Promise<PasskeyAssertion>

/** `passkey` null: no passkey signature, for a group that has none (the list the phone holds names none). */
export async function signList(body: ListBody, keys: PhoneKeys, passkey: PasskeySigner | null): Promise<MemberList> {
  // The signer is the admin of the list before this one (handing the role on names another in the body); `acceptList` checks that.
  if (body.suite !== keys.suite) throw new RangeError('The phone signs in its own suite')
  const assertion = passkey && await passkey(await listChallenge(body))
  return {
    ...body,
    signatures: {
      phone: await sign(keys, 'list', body),
      ...(assertion && { passkey: { authenticatorData: toBase64Url(assertion.authenticatorData), clientDataJSON: toBase64Url(assertion.clientDataJSON), signature: toBase64Url(assertion.signature) } }),
    },
  }
}

/**
 * A new passkey proves that it is held before it is listed (review F13): it answers the challenge of the list that names it, and the answer is checked against the key and the
 * list's origin and host name, as every passkey signature is. `prove` asks the key just made (for its credential id). Throws if there is none or the answer is wrong; a key that
 * cannot sign would lock every later admin action.
 */
export async function provePossession(added: AdminPasskey[], prove: ((key: AdminPasskey) => PasskeySigner) | undefined, body: ListBody): Promise<void> {
  const challenge = await listChallenge(body)
  for (const key of added) {
    const spki = fromBase64Url(key.key)
    const proved = prove && spki && await verifyPasskeySignature(spki, challenge, body.admin.origin, body.admin.rpId, await prove(key)(challenge)).catch(() => false)
    if (!proved) throw new RangeError(`The passkey ${key.name} did not answer. Try again.`)
  }
}

/** For a list at a higher term; `keys` come from `openRecoveryKeys`. */
export async function signListWithRecovery(body: ListBody, keys: PhoneKeys): Promise<MemberList> {
  if (body.suite !== keys.suite) throw new RangeError('The recovery key signs in its own suite')
  return { ...body, signatures: { recovery: await sign(keys, 'list', body) } }
}

/** Both of the admin's signatures, checked with the keys of `anchor`'s admin (the list the phone has). */
export async function signedByAdmin(anchor: ListBody, list: MemberList, body: ListBody): Promise<boolean> {
  const admin = anchor.phones.find(({ id }) => id === anchor.admin.phone)
  const keys = admin && decodeKeys(admin.keys)
  const { phone, passkey } = list.signatures
  if (!keys || !phone || keys.suite !== body.suite || !(await verify(keys, 'list', body, phone))) return false
  // The passkeys of the list the phone holds: none there, and the phone's signature is all that is asked.
  if (anchor.admin.passkeys.length === 0) return true
  if (!passkey) return false
  const [authenticatorData, clientDataJSON, signature] = [passkey.authenticatorData, passkey.clientDataJSON, passkey.signature].map(fromBase64Url)
  if (!authenticatorData || !clientDataJSON || !signature) return false
  const challenge = await listChallenge(body)
  for (const { key: spki } of anchor.admin.passkeys) {
    const key = fromBase64Url(spki)
    if (key && await verifyPasskeySignature(key, challenge, anchor.admin.origin, anchor.admin.rpId, { authenticatorData, clientDataJSON, signature })) return true
  }
  return false
}

export async function signedByRecovery(anchor: ListBody, list: MemberList, body: ListBody): Promise<boolean> {
  const keys = decodeKeys(anchor.recovery.keys)
  return keys !== null && list.signatures.recovery !== undefined && keys.suite === body.suite && await verify(keys, 'list', body, list.signatures.recovery)
}

/**
 * The list, if this phone takes it; null if it is malformed, not signed as above, or does not rank higher than `current`. Never a throw.
 * `current` is null only for the first list. `latestCutoff`: a list whose cutoff is later than this is held back (null now, taken when it comes again once this phone's clock
 * has caught up: lists are sent at every meeting), as an edit dated too far ahead is; a cutoff set far ahead by a wrong clock would otherwise stop every edit (review F2).
 */
export async function acceptList(current: MemberList | null, raw: unknown, latestCutoff = Infinity): Promise<MemberList | null> {
  const list = await readList(raw)
  if (!list) return null
  const body = bodyOf(list)
  if ((list.cutoff ?? 0) > latestCutoff) return null
  if (current) {
    if (list.group !== current.group || list.lowestSuite < current.lowestSuite || list.suite < current.lowestSuite) return null
    if (compareRank(await rankOf(body), await rankOf(bodyOf(current))) <= 0) return null
    if (list.term === current.term) {
      // The cutoff only grows, like the lowest suite: else a later list could let the late edits back in.
      if ((list.cutoff ?? 0) < (current.cutoff ?? 0)) return null
      // A Set: up to MAX_IDS each, and this runs before any signature is checked.
      // Each removed phone stays removed, with the keys it had (its line identity, and it can't be listed again).
      const removed = new Map(list.removed.map(({ id, keys }) => [id, JSON.stringify(keys)]))
      if (!current.removed.every(({ id, keys }) => removed.get(id) === JSON.stringify(keys))) return null
    } else if (list.term > current.term) {
      const back = new Set(list.restored)
      const gone = new Set(current.removed.map(({ id }) => id))
      if (list.phones.some(({ id }) => gone.has(id) && !back.has(id))) return null
    }
  }
  const anchor = current ?? list
  if (list.term < anchor.term) return null
  const signed = list.term > anchor.term ? await signedByRecovery(anchor, list, body) : await signedByAdmin(anchor, list, body)
  return signed ? list : null
}
