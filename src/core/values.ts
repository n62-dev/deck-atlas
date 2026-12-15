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

/** These make checks: `wholeWithin(1, 5)` is a function that says whether a value is a whole number from 1 to 5. */
export const wholeWithin = (min: number, max: number) => (value: unknown) => Number.isInteger(value) && (value as number) >= min && (value as number) <= max
export const oneOf = (known: readonly string[]) => (value: unknown) => known.some(one => one === value)
