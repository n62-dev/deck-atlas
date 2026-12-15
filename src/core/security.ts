export function normalizeScryfallImageUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null

  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname === 'cards.scryfall.io' ? url.href : null
  } catch {
    return null
  }
}
