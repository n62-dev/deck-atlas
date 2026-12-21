import type { Bytes } from './bytes'
import type { PhoneKeys, PublicKeys } from './keys'
import { decodeKeys, listHash, MAX_PHONES, type ListBody } from './list'
import { SECRET_BYTES, type GroupSecret } from './secret'
import { open, seal } from './seal'
import { sign, verify } from './sign'
import { isKnownSuite } from './suite'

/**
 * The gift: a numbered group secret, sealed for some phones of the list and signed by the admin's phone. It is how a new secret reaches the phones after a
 * removal, and how a device that was away gets it back, from the admin or from any phone that holds the gift, or from a file's header (docs/members-design.md
 * section 4), or, for a while after a removal, from the door in the old room (`sync/door.ts`, M6c).
 *
 * Sealing is anonymous (anyone can seal something for any phone), so the signature is what makes a gift the admin's: a phone checks it against the admin of the
 * list it holds, never against anything in the gift, before it opens its box. A gift the admin signed once may be passed on by anyone, since
 * nobody else can change it, and it only opens for the phones it names. The recovery box is for the recovery key, so the recovery code opens backups.
 */

export interface SecretGift {
  suite: number
  group: string
  number: number
  /** The hash of the list the admin made it for, so that a welcome can show the list and the gift belong together. */
  list: string
  /** The secret sealed for each phone, by phone id. */
  boxes: Record<string, string>
  /** The secret sealed for the recovery key, when there is a new secret (not when a phone only joins). */
  recovery?: string
  signature: string
}

export type GiftBody = Omit<SecretGift, 'signature'>

export interface GiftSource {
  /** The admin's phone keys: they sign the gift. */
  keys: PhoneKeys
  list: ListBody
  secret: GroupSecret
  /** The phones to seal it for (ids on the list). */
  to: string[]
  /** Seal it for the recovery key too: for a new secret. */
  forRecovery?: boolean
}

const keysOf = (list: ListBody, id: string): PublicKeys | null => {
  const phone = list.phones.find(listed => listed.id === id)
  return phone ? decodeKeys(phone.keys) : null
}

export async function makeGift({ keys, list, secret, to, forRecovery }: GiftSource): Promise<SecretGift> {
  const boxes: Record<string, string> = {}
  for (const id of to) {
    const phone = keysOf(list, id)
    if (!phone) throw new RangeError('Not a phone of this list')
    boxes[id] = await seal(phone, secret.bytes)
  }
  const recovery = forRecovery ? decodeKeys(list.recovery.keys) : null
  const body: GiftBody = {
    suite: list.suite, group: list.group, number: secret.number, list: await listHash(list), boxes,
    ...(recovery && { recovery: await seal(recovery, secret.bytes) }),
  }
  return { ...body, signature: await sign(keys, 'gift', body) }
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length >= 1 && value.length <= max
const isId = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(value)

/** The gift if it is well formed, as a fresh object with only the known fields; null otherwise, never a throw. Says nothing about the signature. */
export function readGift(raw: unknown): SecretGift | null {
  if (!isObject(raw) || !Number.isSafeInteger(raw.suite) || !isKnownSuite(raw.suite as number) || !isId(raw.group) || !Number.isSafeInteger(raw.number) || (raw.number as number) < 1) return null
  if (!isText(raw.list, 200) || !isText(raw.signature, 20_000) || !isObject(raw.boxes)) return null
  const boxes = raw.boxes
  if (Object.keys(boxes).length > MAX_PHONES || !Object.entries(boxes).every(([id, box]) => isId(id) && isText(box, 16_384))) return null
  if (raw.recovery !== undefined && !isText(raw.recovery, 16_384)) return null
  return {
    suite: raw.suite as number, group: raw.group, number: raw.number as number, list: raw.list, boxes: boxes as Record<string, string>,
    ...(raw.recovery !== undefined && { recovery: raw.recovery }), signature: raw.signature,
  }
}

export const giftBodyOf = ({ signature: _, ...body }: SecretGift): GiftBody => body

/** Is this the admin's gift for this group? Checked with the admin phone's keys in `list`, which is the list this phone holds. */
async function signedByAdmin(list: ListBody, gift: SecretGift): Promise<boolean> {
  const admin = keysOf(list, list.admin.phone)
  return gift.group === list.group && gift.suite >= list.lowestSuite && admin !== null && admin.suite === gift.suite && await verify(admin, 'gift', giftBodyOf(gift), gift.signature)
}

/** Is this gift the admin's of this list (the one that is admin now)? A gift of an admin who handed the role on is not: the new admin makes a new one. */
export const giftIsFromAdmin = signedByAdmin

const asSecret = (number: number, bytes: Bytes | null): GroupSecret | null => (bytes && bytes.length === SECRET_BYTES ? { number, bytes } : null)

/**
 * The secret in a gift for this phone, if the gift is the admin's and has a box for it that opens; null otherwise, and never a throw. `list` is the
 * list this phone holds; `id` is its own phone id.
 */
export async function openGift(keys: PhoneKeys, id: string, list: ListBody, raw: unknown): Promise<{ gift: SecretGift; secret: GroupSecret } | null> {
  const gift = readGift(raw)
  if (!gift || !Object.hasOwn(gift.boxes, id) || !(await signedByAdmin(list, gift))) return null
  const secret = asSecret(gift.number, await open(keys, gift.boxes[id]))
  return secret ? { gift, secret } : null
}

/** For the recovery code: the secret in a gift's recovery box (backups). `keys` come from `openRecoveryKeys`. */
export async function openGiftAsRecovery(recoveryKeys: PhoneKeys, list: ListBody, raw: unknown): Promise<GroupSecret | null> {
  const gift = readGift(raw)
  if (!gift?.recovery || !(await signedByAdmin(list, gift))) return null
  return asSecret(gift.number, await open(recoveryKeys, gift.recovery))
}

