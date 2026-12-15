/** Reading values from a file that could hold anything. */

export type Fields = Record<string, unknown>

export function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** One line of text, cut to a length; empty for anything else. */
export function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : ''
}

export function numberIn(value: unknown, min: number, max: number): number | null {
  return typeof value === 'number' && value >= min && value <= max ? value : null
}

/** A time in milliseconds, or null where there is none. */
export function time(value: unknown): number | null {
  return numberIn(value, 1, Number.MAX_SAFE_INTEGER)
}

export function unknownFields(fields: Fields, known: string[]): Fields {
  return Object.fromEntries(Object.entries(fields).filter(([name]) => !known.includes(name)))
}
