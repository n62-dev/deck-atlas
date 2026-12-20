import { kindOf, type Kind } from './fields'
import { GROUP_ID } from './records'

/**
 * A record's id names the phone that made it: `decks/<phone id>.<random>`. Nobody else can make a record under that id, so two members
 * can't each "make" a game under the same id with different results (H10 in docs/members-findings.md). The phone's id is a hash of its keys
 * (base64url, so it has no dot). Records that came with the move have other ids; they are vouched for by the admin (`kept`) instead.
 */
export function newRecordId(kind: Exclude<Kind, 'group'>, phone: string): string {
  const random = crypto.getRandomValues(new Uint8Array(12))
  return `${kind}/${phone}.${Array.from(random, byte => byte.toString(16).padStart(2, '0')).join('')}`
}

/** The phone id inside a record's id; null if it has none (`group/this`, or an id from the move). */
export function makerOf(record: string): string | null {
  if (kindOf(record) === null || record === GROUP_ID) return null
  const name = record.slice(record.indexOf('/') + 1)
  const dot = name.indexOf('.')
  return dot > 0 ? name.slice(0, dot) : null
}
