/** Looking at values that could be anything, since they come from outside. */

export type Fields = Record<string, unknown>

export function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The same text for the same value, whatever order its fields are in. */
export function canonical(value: unknown): string {
  return JSON.stringify(value, (_, part) =>
    isFields(part) ? Object.fromEntries(Object.keys(part).sort().map(key => [key, part[key]])) : part
  )
}

export function numberIn(value: unknown, min: number, max: number): number | null {
  return typeof value === 'number' && value >= min && value <= max ? value : null
}
