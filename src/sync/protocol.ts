/**
 * The version of what two devices say to each other (docs/members-design.md, "Protocol version"). Every `hello` of a conversation carries it, and a device goes on only with a
 * peer that has the same one. Bump it only for a change that an older build would misread: a new action, or a message whose meaning changed. A change that older builds
 * can skip (a field they ignore) keeps it. A message without a version counts as 1, so the phones of 23 Dec work with later builds that send it.
 */
export const PROTOCOL = 1

/** The version a message says: a missing one is 1; anything that is not a whole number from 1 on is null (a message to be refused). */
export function readProtocol(value: unknown): number | null {
  if (value === undefined) return 1
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 ? value : null
}

/** Which device is the older one when the versions differ: 'this' (ours is the lower), 'other', or null when they are the same. */
export const olderOf = (theirs: number, ours: number = PROTOCOL): 'this' | 'other' | null => (theirs === ours ? null : theirs > ours ? 'this' : 'other')
