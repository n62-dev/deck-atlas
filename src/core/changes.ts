import { isFields } from './old-values'

/** Version of the data format. Raise it when older app versions couldn't read what this one writes. */
export const SCHEMA = 1

/** Everything is stored as changes. See "Changes" in docs/data-and-sync.md. */
export interface Change {
  id: string
  /** Public key of the installation that made it. */
  device: string
  /** Counts that device's changes: 1, 2, 3 … */
  seq: number
  time: number
  /** The value comes from an old Deck Atlas backup. */
  imported: boolean
  record: string
  field: string
  value: unknown
  /** Ids of the changes to this field that were open when it was made. */
  replaces: string[]
  schema: number
  signature: string
}

/** Far above any real value. Keeps one broken change from filling up the phone. */
const MAX_SIZE = 200_000

/** Takes a change from outside apart. null if it doesn't have the shape of one; the value itself isn't checked here. */
export function readChange(raw: unknown): Change | null {
  if (!isFields(raw)) return null
  const { id, device, seq, time, imported, record, field, value, replaces, schema, signature } = raw
  const good = [id, device, record, field, signature].every(isShortText)
    && [seq, time, schema].every(number => Number.isSafeInteger(number) && (number as number) > 0)
    && typeof imported === 'boolean' && value !== undefined && Array.isArray(replaces) && replaces.every(isShortText)
  if (!good) return null
  const change = { id, device, seq, time, imported, record, field, value, replaces, schema, signature } as Change
  return canonical(change).length <= MAX_SIZE ? change : null
}

function isShortText(value: unknown): boolean {
  return typeof value === 'string' && value !== '' && value.length <= 500
}

/** The same text for the same value, whatever order its fields are in. */
export function canonical(value: unknown): string {
  return JSON.stringify(value, (_, part) =>
    isFields(part) ? Object.fromEntries(Object.keys(part).sort().map(key => [key, part[key]])) : part
  )
}
