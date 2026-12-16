import { fieldsOf, kindOf } from '../core/fields'
import type { Stored } from '../core/merge'
import { isFields, type Fields } from '../core/values'

/**
 * The list of what a phone has, which two phones exchange first when they connect, so that each sends only what the other lacks or has
 * in another version. See "Over the same Wi-Fi" in docs/data-and-sync.md.
 */

/** Each record's id and its fingerprint. */
export type List = [id: string, fingerprint: string][]

/**
 * Short, and the same on two phones only if their versions of the record are the same: every field's edit time, whether its owner made
 * it, since when the deck has its owner if it got a new one, and its value. Not the timeline, which is long and never changes after Done, so two phones can't have different ones at the same
 * time. Only fields with an edit count, so a field that an older or newer version doesn't know doesn't make every record differ.
 */
export function fingerprint(record: Stored): string {
  const fields = record as unknown as Fields
  let text = ''
  for (const [name] of fieldsOf(kindOf(record.id)!)) {
    const edit = record.edits[name]
    const since = edit?.since === undefined ? '' : ` ${edit.since}`
    if (isFields(edit)) text += `${name} ${edit.time} ${edit.byOwner}${since} ${name === 'timeline' ? '' : JSON.stringify(fields[name])}\n`
  }
  return hash(text)
}

export function listOf(records: Stored[]): List {
  return records.map(record => [record.id, fingerprint(record)])
}

/** A list from another phone, or null if it isn't one. */
export function readList(raw: unknown[]): List | null {
  const isPair = (pair: unknown) => Array.isArray(pair) && pair.length === 2 && pair.every(part => typeof part === 'string')
  return raw.every(isPair) ? (raw as List) : null
}

/**
 * The fingerprint of a record as another phone sent it, the same as once it is stored here. Not checked further, as `receive` does that:
 * a damaged record only gets a fingerprint that no stored one has.
 */
export function fingerprintOfSent(raw: unknown): string | null {
  const isRecord = isFields(raw) && typeof raw.id === 'string' && kindOf(raw.id) !== null && isFields(raw.edits)
  return isRecord ? fingerprint(raw as unknown as Stored) : null
}

/** FNV-1a, 32 bits. Not for secrets: it only has to tell versions of one record apart. */
function hash(text: string): string {
  let value = 0x811c9dc5
  for (let index = 0; index < text.length; index++) value = Math.imul(value ^ text.charCodeAt(index), 0x01000193)
  return (value >>> 0).toString(36)
}
