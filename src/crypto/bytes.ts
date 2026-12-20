/** Bytes, text and the wire format shared by everything in this folder. Nothing here knows an algorithm. */

export type Bytes = Uint8Array<ArrayBuffer>

export const utf8 = (text: string): Bytes => new TextEncoder().encode(text)

/**
 * The same text for the same value, whatever order its fields are in. Our own copy of `canonical` in `src/core/values.ts`: what is signed
 * must never change because someone tidied that one.
 */
export function canonical(value: unknown): string {
  const isFields = (part: unknown): part is Record<string, unknown> => typeof part === 'object' && part !== null && !Array.isArray(part)
  return JSON.stringify(value, (_, part) => isFields(part) ? Object.fromEntries(Object.keys(part).sort().map(key => [key, part[key]])) : part)
}

export function toBase64Url(bytes: Uint8Array): string {
  let text = ''
  for (const byte of bytes) text += String.fromCharCode(byte)
  return btoa(text).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

/** null unless the text is exactly what `toBase64Url` makes, so one byte string has one spelling. */
export function fromBase64Url(text: string): Bytes | null {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) return null
  try {
    const bytes = Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0))
    return toBase64Url(bytes) === text ? bytes : null
  } catch {
    return null
  }
}

/**
 * The wire format of every signature and box: the suite number, then the parts, each in base64url, separated by dots
 * (`1.<part>.<part>`). The suite goes first, so a reader knows how long each part may be before it looks at one.
 */
export function pack(suite: number, ...parts: Uint8Array[]): string {
  return [suite, ...parts.map(toBase64Url)].join('.')
}

/** null for anything that isn't a suite number and exactly `count` parts. The suite may be one this app doesn't know. */
export function unpack(text: unknown, count: number): { suite: number; parts: Bytes[] } | null {
  if (typeof text !== 'string') return null
  const [suite, ...rest] = text.split('.')
  if (!/^[1-9]\d{0,5}$/.test(suite) || rest.length !== count) return null
  const parts = rest.map(fromBase64Url)
  return parts.every(part => part !== null) ? { suite: Number(suite), parts } : null
}
