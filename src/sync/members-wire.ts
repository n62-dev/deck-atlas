import type { Rank } from '../crypto/list'
import { MAX_EDITS_PER_MESSAGE, MAX_IDS_IN_HAVE } from './limits'
import { readProtocol } from './protocol'

/**
 * The messages of the group's room, as JSON text, and how they are read. Whatever a sender made up gives null, never a throw; what is inside a list, an edit or a
 * gift is read again by `acceptList`, `checkEdit` and `openGift`. Only a phone on the list is ever read (the gate).
 *
 * - `hello` `{ rank, secret, protocol }`: the rank of the list this phone holds (null: none), the number of its newest secret and the protocol version (`protocol.ts`; missing is 1). Sent once for each state of its own.
 * - `lists` `{ list }`: one list, sent in order, the newest last, to a phone whose hello ranks lower.
 * - `have` `{ rank, ids }`: sent only when both hold the same list: the ids of the edits held, so the other sends what is missing.
 * - `edits` `{ edits }`: at most `MAX_EDITS_PER_MESSAGE`, as they were signed.
 * - `gift` `{ gift }`: the admin's signed gift of the newest secret, to a phone whose hello names an older one.
 */

/** The room's actions, by name. */
export const ACTIONS = ['hello', 'lists', 'edits', 'have', 'gift'] as const
export type Name = (typeof ACTIONS)[number]

export interface Hello {
  rank: Rank | null
  secret: number
  /** The protocol version it speaks (1 if the message has none). */
  protocol: number
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isWhole = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0

export function readRank(value: unknown): Rank | null {
  return isObject(value) && isWhole(value.term) && isWhole(value.version) && typeof value.hash === 'string' && value.hash.length > 0 && value.hash.length <= 100
    ? { term: value.term, version: value.version, hash: value.hash }
    : null
}

export function parse(text: unknown): Record<string, unknown> | null {
  try {
    const value: unknown = typeof text === 'string' ? JSON.parse(text) : null
    return isObject(value) ? value : null
  } catch {
    return null
  }
}

export function readHello(text: unknown): Hello | null {
  const message = parse(text)
  const protocol = readProtocol(message?.protocol)
  if (!message || !isWhole(message.secret) || protocol === null) return null
  if (message.rank === null) return { rank: null, secret: message.secret, protocol }
  const rank = readRank(message.rank)
  return rank ? { rank, secret: message.secret, protocol } : null
}

export const readListMessage = (text: unknown): unknown => parse(text)?.list ?? null

export function readHave(text: unknown): { rank: Rank; ids: string[] } | null {
  const message = parse(text)
  const rank = message && readRank(message.rank)
  const ids = message?.ids
  return rank && Array.isArray(ids) && ids.length <= MAX_IDS_IN_HAVE && ids.every(id => typeof id === 'string' && id.length <= 100) ? { rank, ids: ids as string[] } : null
}

/** `tooMany`: more than an honest phone sends in one message, which blocks the sender. */
export function readEditsMessage(text: unknown): { edits: unknown[] } | { tooMany: true } | null {
  const edits = parse(text)?.edits
  if (!Array.isArray(edits)) return null
  return edits.length > MAX_EDITS_PER_MESSAGE ? { tooMany: true } : { edits }
}

export const readGiftMessage = (text: unknown): unknown => parse(text)?.gift ?? null

export const message = (body: Record<string, unknown>): string => JSON.stringify(body)
