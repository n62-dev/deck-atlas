export const MiB = 2 ** 20

/** The most a phone takes in, as it arrives (`packed`) and unpacked, so that someone with the secret can't fill its memory. */
export interface Limit {
  packed: number
  unpacked: number
}
/** A file: packed, 14 times a file of 50 years of games at 150 a year; unpacked, 240 years. */
export const FILE: Limit = { packed: 128 * MiB, unpacked: 256 * MiB }

/** Why a file can't be opened, in words for whoever opens it. */
export class FileProblem extends Error {}

/**
 * What a message from a phone may be, by action, in bytes as Trystero reports them before the message is put together (A10, docs/members-design.md
 * section 4). Far above what a group makes (a list of 50 years is about 1 MiB, an edit under 10 KiB), so only a phone that is turned against the group
 * or has a made-up message meets them. Main's `maxReceiveBytes` (a3c1420) is not on this branch: the members code sets its own, `MAX_RECEIVE`.
 */
export const SIZES: Record<string, number> = {
  hello: 16 * 1024,
  /** One list per message: up to 500,000 ids in each of `kept`, `dropped` and `removed` is the format's own limit; far more than any real list. */
  lists: 16 * MiB,
  edits: 8 * MiB,
  have: 8 * MiB,
  gift: 512 * 1024,
}

/** Trystero's own limit for any message of the room. */
export const MAX_RECEIVE = 16 * MiB

/** Edits in a message: honest phones send `PIECE`. */
export const PIECE = 50
export const MAX_EDITS_PER_MESSAGE = 4 * PIECE
/** Edit ids in one `have`. */
export const MAX_IDS_IN_HAVE = 100_000

/** What one listed phone may send in a minute before it is blocked (`BLOCK`): enough for a new phone to fetch years of games in pieces, with room to spare. */
export interface Rates {
  messages: number
  bytes: number
  /** Each edit costs a signature check (0.08 ms), so they are counted on their own. */
  edits: number
}
export const RATES: Rates = { messages: 600, bytes: 64 * MiB, edits: 20_000 }
export const MINUTE = 60_000
/** How long a phone that floods or sends a forged signature stays blocked, over reconnects (R1). */
export const BLOCK = 10 * MINUTE
