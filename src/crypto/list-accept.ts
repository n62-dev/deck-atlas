import { fromBase64Url, toBase64Url, type Bytes } from './bytes'
import type { PhoneKeys } from './keys'
import { bodyOf, compareRank, decodeKeys, listChallenge, rankOf, readList, type ListBody, type MemberList } from './list'
import { verifyPasskeySignature, type PasskeyAssertion } from './passkey'
import { sign, verify } from './sign'

/**
 * Signing a list, and which list a phone takes. The rules (docs/members-design.md sections 3 and 4, findings H7 and H12):
 * - An admin action is signed by the admin phone's key AND by one of the admin's passkeys (hardware keys), both over the same body. The
 *   passkey's challenge is the body's hash. A list missing either is refused.
 * - A list with a higher term was signed by the recovery key, which is in the list the phone has. Nothing else raises the term.
 * - Who signs is decided by the list the phone has now, never by the new list itself: else anyone could sign a list for themselves. Only the
 *   first list (`current` null: a new group, or a phone joining, whose hash it checked out of band) stands on its own admin.
 * - A list is taken only if it ranks higher than the one the phone has (term, version, hash), keeps the group, never lowers the lowest suite or the cutoff and
 *   never takes a removed phone back. So lists never go back, and phones that see the same lists in any order end with the same one.
 */

/** Asks for the admin's lock (`navigator.credentials.get` with this challenge); tests make an assertion of their own. */
export type PasskeySigner = (challenge: Bytes) => Promise<PasskeyAssertion>

export async function signList(body: ListBody, keys: PhoneKeys, passkey: PasskeySigner): Promise<MemberList> {
  // The signer is the admin of the list before this one (handing the role on names another in the body); `acceptList` checks that.
  if (body.suite !== keys.suite) throw new RangeError('The phone signs in its own suite')
  const assertion = await passkey(await listChallenge(body))
  return {
    ...body,
    signatures: {
      phone: await sign(keys, 'list', body),
      passkey: { authenticatorData: toBase64Url(assertion.authenticatorData), clientDataJSON: toBase64Url(assertion.clientDataJSON), signature: toBase64Url(assertion.signature) },
    },
  }
}

/** For a list at a higher term; `keys` come from `openRecoveryKeys`. */
export async function signListWithRecovery(body: ListBody, keys: PhoneKeys): Promise<MemberList> {
  if (body.suite !== keys.suite) throw new RangeError('The recovery key signs in its own suite')
  return { ...body, signatures: { recovery: await sign(keys, 'list', body) } }
}

/** Both of the admin's signatures, checked with the keys of `anchor`'s admin (the list the phone has). */
async function signedByAdmin(anchor: ListBody, list: MemberList, body: ListBody): Promise<boolean> {
  const admin = anchor.phones.find(({ id }) => id === anchor.admin.phone)
  const keys = admin && decodeKeys(admin.keys)
  const { phone, passkey } = list.signatures
  if (!keys || !phone || !passkey || keys.suite !== body.suite || !(await verify(keys, 'list', body, phone))) return false
  const [authenticatorData, clientDataJSON, signature] = [passkey.authenticatorData, passkey.clientDataJSON, passkey.signature].map(fromBase64Url)
  if (!authenticatorData || !clientDataJSON || !signature) return false
  const challenge = await listChallenge(body)
  for (const spki of anchor.admin.passkeys) {
    const key = fromBase64Url(spki)
    if (key && await verifyPasskeySignature(key, challenge, anchor.admin.origin, anchor.admin.rpId, { authenticatorData, clientDataJSON, signature })) return true
  }
  return false
}

async function signedByRecovery(anchor: ListBody, list: MemberList, body: ListBody): Promise<boolean> {
  const keys = decodeKeys(anchor.recovery.keys)
  return keys !== null && list.signatures.recovery !== undefined && keys.suite === body.suite && await verify(keys, 'list', body, list.signatures.recovery)
}

/**
 * The list, if this phone takes it; null if it is malformed, not signed as above, or does not rank higher than `current`. Never a throw.
 * `current` is null only for the first list.
 */
export async function acceptList(current: MemberList | null, raw: unknown): Promise<MemberList | null> {
  const list = await readList(raw)
  if (!list) return null
  const body = bodyOf(list)
  if (current) {
    if (list.group !== current.group || list.lowestSuite < current.lowestSuite || list.suite < current.lowestSuite) return null
    // The cutoff only grows, like the lowest suite: else a later list could let the late edits back in.
    if ((list.cutoff ?? 0) < (current.cutoff ?? 0)) return null
    if (compareRank(await rankOf(body), await rankOf(bodyOf(current))) <= 0) return null
    // A Set: up to MAX_IDS each, and this runs before any signature is checked.
    const removed = new Set(list.removed)
    if (!current.removed.every(id => removed.has(id))) return null
  }
  const anchor = current ?? list
  if (list.term < anchor.term) return null
  const signed = list.term > anchor.term ? await signedByRecovery(anchor, list, body) : await signedByAdmin(anchor, list, body)
  return signed ? list : null
}
