import { fromBase64Url, toBase64Url } from './bytes'
import { openGift, type SecretGift } from './gift'
import { phoneId, type PhoneKeys, type PublicKeys } from './keys'
import { bodyOf, decodeKeys, listHash, readWireKeys, type MemberList } from './list'
import { acceptList } from './list-accept'
import type { GroupSecret } from './secret'
import { hashData, isKnownSuite, suiteOf, type Suite } from './suite'

/**
 * Joining (docs/members-design.md section 4, Norman, 2026-12-20): two scans, one in each direction. Each phone shows a code that holds only its suite, the
 * hash of its keys (its phone id) and a random one-time room name: 96 characters in suite 1, as text for a phone with no camera. Nothing in one code is
 * of use alone; with both, the two phones work out the same room (name and password) and meet there, and once each has shown a nonce of its own (the new device's committed to first) the same check code. The keys, the list and the
 * secret travel in that room; each side checks the keys it receives against the hash it scanned.
 */

const PAGE = 'https://atlas.n62.dev/'
const PAIR = '#pair='

export interface PairCode {
  suite: number
  /** The phone id (a hash of the keys) of the phone that shows the code. */
  hash: string
  /** 16 random bits times eight, as text: this phone's half of the one-time room. */
  room: string
}

export function newPairCode(keys: Pick<PublicKeys, 'suite'>, hash: string): PairCode {
  return { suite: keys.suite, hash, room: toBase64Url(crypto.getRandomValues(new Uint8Array(16))) }
}

/** The code as the link its QR code holds, or as the text a phone without a camera shows: 96 characters in suite 1. `page` is the app's address; the code goes after `#`, so no server sees it. */
export const pairLink = ({ suite, hash, room }: PairCode, page = PAGE): string => `${new URL('./', page).href}${PAIR}${suite}.${hash}.${room}`

/** The code in a scanned or pasted text: such a link from any host, or the part after `#pair=`. null if it isn't one. The suite may be one this app doesn't know. */
export function readPairLink(text: string): PairCode | null {
  const at = text.indexOf(PAIR)
  const [suite, hash, room, ...rest] = (at === -1 ? text : text.slice(at + PAIR.length)).trim().split('.')
  if (rest.length > 0 || !/^[1-9]\d{0,5}$/.test(suite ?? '') || !/^[A-Za-z0-9_-]{20,100}$/.test(hash ?? '') || !fromBase64Url(hash)) return null
  return room !== undefined && fromBase64Url(room)?.length === 16 ? { suite: Number(suite), hash, room } : null
}

/** The pair in the one order both sides use, so each works out the same. */
const together = (a: PairCode, b: PairCode): PairCode[] => [a, b].sort((one, other) => (`${one.hash}.${one.room}` < `${other.hash}.${other.room}` ? -1 : 1))

/** The suite both can speak: the lower one. Throws `UnknownSuiteError` for one this app doesn't know. */
export const pairSuite = (a: PairCode, b: PairCode): Suite => suiteOf(Math.min(a.suite, b.suite))

/** The one-time room, from both codes. Different from the check code, which is shown: nobody can work either out of the other. */
export async function joiningRoom(a: PairCode, b: PairCode): Promise<{ name: string; password: string }> {
  const bits = await hashData(pairSuite(a, b), 'joining', together(a, b))
  return { name: toBase64Url(bits.subarray(0, 16)), password: toBase64Url(bits.subarray(16, 32)) }
}

const CHECK_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

// --- The nonces (review F8): the check code depends on one random value from each side, and the new device commits to its own first ---

/** 32 random bytes as base64url: one side's contribution to the check code, kept secret until the other side has shown its own. */
export const newJoinNonce = (): string => toBase64Url(crypto.getRandomValues(new Uint8Array(32)))

/** What a side sends first to bind itself to its nonce: a hash of it, bound to the pair's suite and to the tag `joining-commit`. Shown before the other nonce is known, so nobody can pick a nonce to suit the other. */
export async function commitTo(suite: Suite, nonce: string): Promise<string> {
  return toBase64Url((await hashData(suite, 'joining-commit', nonce)).subarray(0, 32))
}

const read32 = (raw: unknown): string | null => (typeof raw === 'string' && /^[A-Za-z0-9_-]{43}$/.test(raw) && fromBase64Url(raw)?.length === 32 ? raw : null)

/** A nonce as received: exactly 32 bytes of base64url; null for anything else, never a throw. */
export const readNonce = read32
/** A commitment as received: exactly 32 bytes of base64url. */
export const readCommit = read32

/**
 * The check code, 16 characters of 32 in four groups (80 bits, findings H5): `K7QM-2XRP-9DFA-WT4C`. Both phones show it, and for joining by text two people read it
 * out to each other over a video call; the admin goes on only if it matches. It comes from both codes and both nonces (the admin's, and the new device's, which it committed to
 * before it saw the admin's): a swapped key or room on one side changes it, and nobody can choose a code to make the two sides' codes agree.
 */
export async function checkCode(a: PairCode, b: PairCode, nonces: { admin: string; device: string }): Promise<string> {
  const bits = await hashData(pairSuite(a, b), 'check', { codes: together(a, b), admin: nonces.admin, device: nonces.device })
  let text = ''
  for (let at = 0; at < 80; at += 5) {
    const [byte, offset] = [at >> 3, at & 7]
    const window = (bits[byte] << 8) | (bits[byte + 1] ?? 0)
    text += CHECK_ALPHABET[(window >> (11 - offset)) & 31]
  }
  return text.match(/.{4}/g)!.join('-')
}

/** What was typed or read out, as a check code: capitals, dashes and spaces don't matter. null if it isn't 16 characters of the alphabet. */
export function readCheckCode(typed: string): string | null {
  const letters = typed.toUpperCase().replace(/[\s-]/g, '')
  return letters.length === 16 && [...letters].every(letter => CHECK_ALPHABET.includes(letter)) ? letters.match(/.{4}/g)!.join('-') : null
}

/** The keys a phone sent, if they are well formed and are the ones whose hash this phone scanned; null otherwise, never a throw. */
export async function keysOfCode(raw: unknown, code: PairCode): Promise<PublicKeys | null> {
  if (!isKnownSuite(code.suite)) return null
  const wire = readWireKeys(raw, code.suite, true)
  const keys = wire && decodeKeys(wire)
  return keys && keys.suite === code.suite && await phoneId(keys) === code.hash ? keys : null
}

// --- What the admin's phone sends once the new device has said go ---

/** The lists (the newest last, the ones before it in order for a device that is behind) and the gift. */
export interface Welcome {
  lists: unknown[]
  gift: unknown
}

export const MAX_LISTS_IN_WELCOME = 60

export function readWelcome(raw: unknown): Welcome | null {
  const welcome = raw as Welcome | null
  const ok = typeof raw === 'object' && raw !== null && Array.isArray(welcome?.lists) && welcome.lists.length >= 1 && welcome.lists.length <= MAX_LISTS_IN_WELCOME
  return ok ? { lists: welcome!.lists, gift: welcome!.gift } : null
}

export interface Joined {
  list: MemberList
  gift: SecretGift
  secret: GroupSecret
}

/**
 * What a new device does with a welcome (it has no list yet): the newest list has to be signed by its own admin (the first list stands on its own admin, so
 * the admin it scanned is what ties it to this group: the list's admin phone is the phone id in the code), has to hold this phone, and the gift has to be the admin's, made for exactly
 * this list, with a box for this phone. Returns null for anything else, and never throws.
 */
export async function openWelcome(keys: PhoneKeys, id: string, admin: PairCode, raw: unknown): Promise<Joined | null> {
  const welcome = readWelcome(raw)
  const list = welcome && await acceptList(null, welcome.lists[welcome.lists.length - 1])
  if (!list || list.admin.phone !== admin.hash || !list.phones.some(phone => phone.id === id)) return null
  const opened = await openGift(keys, id, bodyOf(list), welcome.gift)
  return opened && opened.gift.list === await listHash(bodyOf(list)) ? { list, ...opened } : null
}

