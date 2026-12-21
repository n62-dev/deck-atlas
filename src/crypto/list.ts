import { fromBase64Url, toBase64Url, type Bytes } from './bytes'
import { phoneId, type PublicKeys } from './keys'
import { hasOwnConnectionKey, hashData, isKnownSuite, suiteOf } from './suite'

/**
 * The member list, as in sections 3 and 4 of docs/members-design.md. It is plain JSON (every key and signature is base64url text), so it is
 * stored, sent and hashed as it is. What is signed is the list without its `signatures`: `listHash` is the challenge of the admin's passkey.
 * Who may sign a list, and which list wins, is in `list-accept.ts`.
 */

/** A phone's public keys as text. */
export interface WireKeys {
  suite: number
  sign: string
  seal: string
  /** Only for a suite with a connection key of its own (`hasOwnConnectionKey`); it is in the list's hash and in the phone's id. */
  connection?: string
}

/** A listed device is `device` (a phone, a tablet), or `server`: an always-on helper such as the Pi. A server is a full member that is no person (Norman, 2026-12-20). */
export type PhoneKind = 'device' | 'server'
export const PHONE_KINDS: readonly PhoneKind[] = ['device', 'server']
/** The longest `label`, in characters. */
export const MAX_LABEL = 20
/** What a server's `player` is: nothing a person could be, so a server owns no player and decks, and counts as nobody's phone in the replay. */
export const serverPlayer = (id: string): string => `servers/${id}`

export interface ListPhone {
  /** The hash of its public keys (`phoneId`). */
  id: string
  keys: WireKeys
  /** The player (a record id) this phone belongs to. A player may have several phones. */
  player: string
  /** The player's name, as the admin picked it when adding the device. */
  name: string
  kind: PhoneKind
  /** Typed by the admin: empty by default for a device (it only tells a player's devices apart, "tablet"), required for a server ("Pi"). Plain text of at most `MAX_LABEL` characters. */
  label: string
  /** When the phone was added (milliseconds since 1970 on the admin's clock); decides who may change a player's records (the replay). */
  added: number
}

/** Names in a list are compared trimmed and without regard to case: "YubiKey A" and " yubikey a " are one name (Norman, 2026-12-21). */
export const sameName = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase()

/** An admin passkey: its public key, and a name the admin typed for a security key ("YubiKey A") or the app gave the device's own ("Passkey on this device"), so that the right one is removed when one is lost (Norman, 2026-12-20). */
export interface AdminPasskey {
  /** The public key (SPKI) as base64url. */
  key: string
  name: string
  /** The credential's id (base64url), which a new admin device after a handover or the recovery code needs to ask for it (`residentKey` is 'discouraged'). Left out of an older list: same bytes, same hash. */
  id?: string
}
/** The name the app gives the device's own passkey. */
export const DEVICE_PASSKEY = 'Passkey on this device'
/** The longest passkey name (a little over `MAX_LABEL`, so that `DEVICE_PASSKEY` fits). */
export const MAX_PASSKEY_NAME = 24

/**
 * A removed device: its id, the name the list had for it, when it was removed (milliseconds since 1970 on the admin's clock) and the public keys it had. The keys stay so
 * that its line identity is known (the door sends it the list) and it can't be listed again; what it signs afterwards is not believed (no waiting edits, review F1).
 */
export interface RemovedPhone { id: string; name: string; at: number; keys: WireKeys; /** Its player, so that a recovery can bring it back (`restored`); absent from a server. */ player?: string }

export interface ListBody {
  /** The suite of the key that signed the list. */
  suite: number
  group: string
  /** Raised by the recovery code only. A higher term outranks any version of a lower one. */
  term: number
  version: number
  /** Only goes up. */
  lowestSuite: number
  admin: {
    /** The id of the admin's phone, which is on the list. */
    phone: string
    /** None, one or two passkeys (SPKI, ES256) with a name each; an admin action is valid with any one of them. None: the admin chose to go without (Norman, 2026-12-20), and the admin phone's own signature is enough. */
    passkeys: AdminPasskey[]
    /** What the passkey was made for: the page's origin and its host name. */
    origin: string
    rpId: string
  }
  /** The recovery key's public keys, and its private keys locked with the recovery code (`makeRecoveryKeys`). Travels with every list. */
  recovery: { keys: WireKeys; box: string }
  phones: ListPhone[]
  /** Phones that were removed, for good: their ids can't be listed again (H9), and the admin panel and the group's "Removed" fold name them. Only grows; in ascending order of `id`; at most `MAX_REMOVED`. */
  removed: RemovedPhone[]
  /** Edits the admin vouched for: they count without a listed signer or a signature. Sorted. */
  kept: string[]
  /** Edits that were undone though their signer is listed. Sorted. */
  dropped: string[]
  /**
   * Set when a Fresh start restores a snapshot (Norman, 2026-12-20): an edit of a listed phone dated before this time that is not in `kept`
   * doesn't count, so a late edit from a phone that was offline when the data was restored can't come back. Only grows. Left out of a list that
   * never restored one, so that list is the same bytes and the same hash as before this field existed.
   */
  cutoff?: number
  /** Only a recovery sets it: removed phones that this list lists again on purpose ("Bring back"); any other list at a higher term that lists one is refused (`acceptList`). Not carried on. */
  restored?: string[]
}

/** What `navigator.credentials.get` gave, as text. */
export interface PasskeyProof { authenticatorData: string; clientDataJSON: string; signature: string }

export interface ListSignatures {
  /** The admin phone's key over the body. With `passkey`: an admin action. */
  phone?: string
  passkey?: PasskeyProof
  /** The recovery key over the body: a new term. */
  recovery?: string
}

export interface MemberList extends ListBody { signatures: ListSignatures }

export const MAX_PHONES = 100
/** In `kept` and `dropped` each. */
export const MAX_IDS = 500_000
/** The most removed devices a list names (each carries its keys, and every read checks that they fit the id). A group has at most `MAX_PHONES` devices at a time. */
export const MAX_REMOVED = 1000

export const bodyOf = (list: MemberList): ListBody => (({ signatures: _, ...body }) => body)(list)

export const wireKeys = (keys: PublicKeys): WireKeys => ({
  suite: keys.suite, sign: toBase64Url(keys.sign), seal: toBase64Url(keys.seal), ...(keys.connection && { connection: toBase64Url(keys.connection) }),
})

/** null if a part isn't base64url. */
export function decodeKeys(keys: WireKeys): PublicKeys | null {
  const [sign, seal, connection] = [fromBase64Url(keys.sign), fromBase64Url(keys.seal), keys.connection === undefined ? undefined : fromBase64Url(keys.connection)]
  return sign && seal && connection !== null ? { suite: keys.suite, sign, seal, ...(connection && { connection }) } : null
}

// --- Hash and rank ---

/** What the passkey signs: the hash of the body, with the suite and `list` tag first as for every signature. */
export const listChallenge = async (body: ListBody): Promise<Bytes> => new Uint8Array(await hashData(suiteOf(body.suite), 'list', body))
export const listHash = async (body: ListBody): Promise<string> => toBase64Url(await listChallenge(body))

export interface Rank {
  term: number
  version: number
  hash: string
}

export const rankOf = async (body: ListBody): Promise<Rank> => ({ term: body.term, version: body.version, hash: await listHash(body) })

/** A total order: by term, then version, then hash. Negative if `a` ranks lower. Every phone gets the same answer, so they pick the same list. */
export function compareRank(a: Rank, b: Rank): number {
  if (a.term !== b.term) return a.term - b.term
  if (a.version !== b.version) return a.version - b.version
  return a.hash === b.hash ? 0 : a.hash < b.hash ? -1 : 1
}

// --- Reading what a sender made up ---

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isWhole = (value: unknown, least = 0): value is number => Number.isSafeInteger(value) && (value as number) >= least
const isText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length >= 1 && value.length <= max
const isId = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(value)
/** base64url, as `toBase64Url` makes it (one spelling per byte string). Long enough for the keys of a later suite. */
const isBytes = (value: unknown, max = 8192): value is string => isText(value, max) && fromBase64Url(value) !== null

/** Ids in strictly ascending order: one spelling for one set, so the same list is the same bytes on every phone. */
function readIds(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > MAX_IDS) return null
  return value.every((id, at) => isId(id) && (at === 0 || value[at - 1] < id)) ? value : null
}

/**
 * The removed devices, in strictly ascending order of id (one spelling for one list); null if one is malformed. The keys are read as a listed phone's are (a connection key where
 * the suite has one of its own), and the id has to be the hash of them. Their suite may be below the lowest one: such an edit is refused anyway (`checkEdit`).
 */
async function readRemoved(value: unknown): Promise<RemovedPhone[] | null> {
  if (!Array.isArray(value) || value.length > MAX_REMOVED) return null
  const removed: RemovedPhone[] = []
  for (const entry of value as unknown[]) {
    if (!isObject(entry) || !isId(entry.id) || !isPlain(entry.name, 40) || !isWhole(entry.at) || (removed.length > 0 && removed[removed.length - 1].id >= entry.id)) return null
    const keys = readWireKeys(entry.keys, 1, true)
    const decoded = keys && decodeKeys(keys)
    if (!keys || !decoded || entry.id !== await phoneId(decoded)) return null
    if (entry.player !== undefined && !isText(entry.player, 100)) return null
    removed.push({ id: entry.id, name: entry.name, at: entry.at, keys, ...(entry.player !== undefined && { player: entry.player }) })
  }
  return removed
}

/** A phone's keys in a suite with a connection key of its own have to include it, and without one may not. The recovery key never connects (`connects` false): it has none. */
export function readWireKeys(value: unknown, lowestSuite: number, connects: boolean): WireKeys | null {
  if (!isObject(value) || !isWhole(value.suite, lowestSuite) || !isKnownSuite(value.suite) || !isBytes(value.sign) || !isBytes(value.seal)) return null
  if (connects && hasOwnConnectionKey(suiteOf(value.suite)) ? !isBytes(value.connection) : value.connection !== undefined) return null
  return { suite: value.suite, sign: value.sign, seal: value.seal, ...(value.connection !== undefined && { connection: value.connection as string }) }
}

/** Characters that make no mark of their own or turn the text round (a zero-width space, direction marks, a byte order mark). The joiner of an emoji sequence is allowed. */
const INVISIBLE = /[\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/

/** Plain text, as a person types it: no control characters or line breaks, nothing invisible or turned round, no space at either end. */
const isPlain = (value: unknown, max: number, least = 1): value is string =>
  typeof value === 'string' && value.length >= least && value.length <= max && !/[\p{Cc}\p{Cs}\p{Co}\p{Cn}\p{Zl}\p{Zp}]/u.test(value) && !INVISIBLE.test(value) && value === value.trim()

function readSignatures(value: unknown): ListSignatures | null {
  if (!isObject(value)) return null
  const { phone, passkey, recovery } = value
  // A signature is `<suite>.<part>` (see `pack`); `verify` reads it.
  if (phone !== undefined && !isText(phone, 20_000)) return null
  if (recovery !== undefined && !isText(recovery, 20_000)) return null
  if (passkey !== undefined && !(isObject(passkey) && isBytes(passkey.authenticatorData, 1000) && isBytes(passkey.clientDataJSON, 2000) && isBytes(passkey.signature, 200))) return null
  return {
    ...(phone !== undefined && { phone }),
    ...(passkey !== undefined && { passkey: { authenticatorData: passkey.authenticatorData, clientDataJSON: passkey.clientDataJSON, signature: passkey.signature } as PasskeyProof }),
    ...(recovery !== undefined && { recovery }),
  }
}

/**
 * The list, if it is well formed; null otherwise and never a throw, whatever a sender made up. A fresh object with only the known fields, so
 * extra fields change nothing (not the hash either). Each phone's id is worked out from its keys; ids are in order, so one list has one spelling.
 * Says nothing about the signatures: see `acceptList`.
 */
export async function readList(raw: unknown): Promise<MemberList | null> {
  if (!isObject(raw)) return null
  const { suite, group, term, version, lowestSuite, admin, recovery } = raw
  if (!isWhole(suite, 1) || !isKnownSuite(suite) || !isId(group) || !isWhole(term) || !isWhole(version, 1) || !isWhole(lowestSuite, 1) || !isKnownSuite(lowestSuite)) return null
  if (raw.cutoff !== undefined && !isWhole(raw.cutoff)) return null
  if (!isObject(admin) || !isObject(recovery) || !Array.isArray(raw.phones) || raw.phones.length > MAX_PHONES) return null
  const [removed, kept, dropped, signatures] = [await readRemoved(raw.removed), readIds(raw.kept), readIds(raw.dropped), readSignatures(raw.signatures)]
  const recoveryKeys = readWireKeys(recovery.keys, lowestSuite, false)
  const restored = raw.restored === undefined ? undefined : readIds(raw.restored)
  if (!removed || !kept || !dropped || !signatures || !recoveryKeys || restored === null || !isText(recovery.box, 16_384)) return null
  const { phone, passkeys, origin, rpId } = admin
  if (!isId(phone) || !Array.isArray(passkeys) || passkeys.length > 2) return null
  const keys: AdminPasskey[] = []
  for (const entry of passkeys as unknown[]) {
    if (!isObject(entry) || !isBytes(entry.key, 400) || !isPlain(entry.name, MAX_PASSKEY_NAME) || keys.some(({ key, name }) => key === entry.key || sameName(name, entry.name as string))) return null
    if (entry.id !== undefined && !isBytes(entry.id, 1400)) return null
    keys.push({ key: entry.key, name: entry.name, ...(entry.id !== undefined && { id: entry.id as string }) })
  }
  if (!isText(origin, 200) || !isText(rpId, 100)) return null

  const phones: ListPhone[] = []
  for (const entry of raw.phones as unknown[]) {
    if (!isObject(entry) || !isId(entry.id) || !isText(entry.player, 100) || !isPlain(entry.name, 40) || !isWhole(entry.added)) return null
    // A server has to have a label (Norman, 2026-12-20: "Pi"), since it has no player's name to tell it by; for a device it is optional.
    if (!PHONE_KINDS.includes(entry.kind as PhoneKind) || !isPlain(entry.label, MAX_LABEL, entry.kind === 'server' ? 1 : 0)) return null
    // A server is no person: its player can only be the made-up one, and the admin's own phone is a device (it signs with a passkey).
    if ((entry.kind === 'server') !== (entry.player === serverPlayer(entry.id)) || (entry.kind === 'server' && entry.id === phone)) return null
    const keys = readWireKeys(entry.keys, lowestSuite, true)
    const decoded = keys && decodeKeys(keys)
    if (!keys || !decoded || entry.id !== await phoneId(decoded) || (phones.length > 0 && phones[phones.length - 1].id >= entry.id)) return null
    phones.push({ id: entry.id, keys, player: entry.player, name: entry.name, kind: entry.kind as PhoneKind, label: entry.label, added: entry.added })
  }
  const gone = new Set(removed.map(({ id }) => id))
  if (!phones.some(listed => listed.id === phone) || phones.some(listed => gone.has(listed.id))) return null
  return {
    suite, group, term, version, lowestSuite,
    admin: { phone, passkeys: keys, origin, rpId },
    recovery: { keys: recoveryKeys, box: recovery.box },
    phones, removed, kept, dropped, signatures,
    ...(raw.cutoff !== undefined && { cutoff: raw.cutoff as number }),
    ...(restored !== undefined && { restored }),
  }
}

// --- The next list ---

const sortedSet = (ids: Iterable<string>): string[] => [...new Set(ids)].sort()

type Changes = Partial<Pick<ListBody, 'suite' | 'admin' | 'recovery' | 'lowestSuite' | 'phones' | 'removed' | 'kept' | 'dropped' | 'cutoff' | 'restored'>>

/** The body of the next version: the same, with the changes, the sets in order. To be signed by the admin (`signList`). */
export function nextList(list: ListBody, changes: Changes): ListBody {
  const { restored: _, ...before } = bodyOf({ ...list, signatures: {} })
  const next = { ...before, ...changes, version: list.version + 1 }
  return { ...next, phones: [...next.phones].sort((a, b) => (a.id < b.id ? -1 : 1)), removed: [...new Map(next.removed.map(phone => [phone.id, phone])).values()].sort((a, b) => (a.id < b.id ? -1 : 1)), kept: sortedSet(next.kept), dropped: sortedSet(next.dropped) }
}

/** A list at a higher term, for the recovery code to sign (`signListWithRecovery`): whoever has the code makes a new admin. */
export const recoveredList = (list: ListBody, changes: Changes): ListBody => ({ ...nextList(list, changes), term: list.term + 1 })

/** `keep`: edits the admin vouches for in the same list; for a player's first device, the winners of their records (`keptForNewDevice`, review F4). */
export function addPhone(list: ListBody, phone: ListPhone, keep: string[] = []): ListBody {
  if (list.removed.some(({ id }) => id === phone.id)) throw new RangeError('This phone was removed; it has to join with new keys')
  if (list.phones.some(listed => listed.id === phone.id)) throw new RangeError('This phone is on the list already')
  return nextList(list, { phones: [...list.phones, phone], ...(keep.length > 0 && { kept: [...list.kept, ...keep] }) })
}

/**
 * Removing phones is a Fresh start of today's data (section 5): the others stay, `kept` is `winners` from the replay with the old list (what
 * counts today, so the removed phones' games and decks stay), and `dropped` stays. The admin's own phone can't be removed; hand the role on first.
 */
export function removePhones(list: ListBody, ids: string[], winners: Iterable<string>, at = Date.now()): ListBody {
  if (ids.includes(list.admin.phone)) throw new RangeError('The admin phone can’t be removed: hand the role on first')
  const gone = list.phones.filter(({ id }) => ids.includes(id)).map(({ id, name, keys, player, kind }) => ({ id, name, at, keys, ...(kind === 'device' && { player }) }))
  if (new Set([...list.removed.map(({ id }) => id), ...gone.map(({ id }) => id)]).size > MAX_REMOVED) throw new RangeError('Too many removed devices')
  return nextList(list, { phones: list.phones.filter(({ id }) => !ids.includes(id)), removed: [...list.removed, ...gone], kept: [...winners] })
}
