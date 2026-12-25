/**
 * A list of cards from Scryfall that this phone keeps in its own storage, never shared and never in this repository (Scryfall's terms): the
 * planes (plane-cards.ts) and the schemes (scheme-cards.ts). One search, its pages one after the other, each card trimmed to what the
 * window shows; asked for again only once the kept list is a week old. Offline, what is kept is used.
 */

/** Scryfall: "downloading card data once per week … would most likely be sufficient". */
export const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const TIMEOUT_MS = 10_000
/** 176 plane prints fill two pages of 175; a third would be a surprise, a fourth a mistake. */
const MAX_PAGES = 3
/** Scryfall allows 2 searches a second (its rate limits). */
const PAGE_PAUSE_MS = 600

export interface Kept<Card> {
  cards: Card[]
  /** When Scryfall was asked, in ms. */
  fetchedAt: number
}

type Store = Pick<Storage, 'getItem' | 'setItem'>
export interface Asking {
  storage?: Store
  fetcher?: typeof fetch
  now?: number
  wait?: (ms: number) => Promise<unknown>
}

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/** A field of a card, cut to `max`; null if it isn't text. */
export const text = (value: unknown, max: number): string | null => (typeof value === 'string' ? value.slice(0, max) : null)

/** What this phone kept under `key`, or null. */
export function loadCards<Card>(key: string, isCard: (value: unknown) => value is Card, storage?: Pick<Storage, 'getItem'>): Kept<Card> | null {
  try {
    const kept = JSON.parse((storage ?? localStorage).getItem(key) ?? 'null') as Partial<Kept<unknown>> | null
    return typeof kept === 'object' && kept !== null && Array.isArray(kept.cards) && Number.isFinite(kept.fetchedAt) && kept.cards.every(isCard) ? (kept as Kept<Card>) : null
  } catch {
    return null
  }
}

/** Asks Scryfall for `search` and keeps the cards. Returns what is kept now; throws if Scryfall couldn't be asked, which leaves what was kept before. */
export async function fetchCards<Card>(
  key: string, search: string, trim: (value: unknown) => Card | null, { storage = localStorage, fetcher = fetch, now = Date.now(), wait = pause }: Asking = {},
): Promise<Kept<Card>> {
  const cards: Card[] = []
  let url: string | null = `https://api.scryfall.com/cards/search?q=${search}`
  for (let page = 0; url && page < MAX_PAGES; page++) {
    if (page > 0) await wait(PAGE_PAUSE_MS)
    const response: Response = await fetcher(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (!response.ok) throw new Error(`Scryfall answered ${response.status}`)
    const payload = (await response.json()) as { data?: unknown; has_more?: unknown; next_page?: unknown }
    if (!Array.isArray(payload.data)) throw new Error('Scryfall sent no cards')
    cards.push(...payload.data.map(trim).filter((card): card is Awaited<Card> & Card => card !== null))
    const next: string | null = payload.has_more === true && typeof payload.next_page === 'string' ? payload.next_page : null
    url = next?.startsWith('https://api.scryfall.com/') ? next : null
  }
  if (cards.length === 0) throw new Error('Scryfall sent no cards')
  const kept = { cards, fetchedAt: now }
  try {
    storage.setItem(key, JSON.stringify(kept))
  } catch {
    // The storage is full: they are used for now and asked for again next time.
  }
  return kept
}

/** Whether the kept list should be asked for again: there is none, or it is a week old. */
export const isStale = (kept: Kept<unknown> | null, now = Date.now()): boolean => kept === null || now - kept.fetchedAt >= WEEK_MS
