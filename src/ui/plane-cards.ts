import { normalizeScryfallImageUrl } from '../core/security'
import { isPlaneSet, PLANE_SETS, type PlaneCard } from '../core/planes'

/**
 * Planechase's cards from Scryfall (docs/game-modes-research.md, "Planechase cards"): one search for the planes and phenomena of every set
 * the app knows, trimmed to what the window shows and kept in this phone's own storage, never shared and never in this repository (Scryfall's
 * terms). Asked for when Planechase is switched on at the start screen, on Settings › Battlefield › Planechase and by its Download planes or
 * Refresh, never at a game's start; again only once the kept list is a week old. Offline, what is kept is used.
 */

export const PLANES_KEY = 'deck-atlas-planes'
/** Scryfall: "downloading card data once per week … would most likely be sufficient". */
export const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const SEARCH = `https://api.scryfall.com/cards/search?q=${encodeURIComponent(`layout:planar (${PLANE_SETS.map(({ set }) => `set:${set}`).join(' or ')})`)}&unique=prints`
const TIMEOUT_MS = 10_000
/** 176 prints fill two pages of 175; a third would be a surprise, a fourth a mistake. */
const MAX_PAGES = 3
/** Scryfall allows 2 searches a second (its rate limits). */
const PAGE_PAUSE_MS = 600

export interface KeptPlanes {
  cards: PlaneCard[]
  /** When Scryfall was asked, in ms. */
  fetchedAt: number
}

type Store = Pick<Storage, 'getItem' | 'setItem'>

const text = (value: unknown, max: number): string | null => (typeof value === 'string' ? value.slice(0, max) : null)

/** A card as Scryfall sends it, trimmed; null if something the window needs is missing. */
export function trim(value: unknown): PlaneCard | null {
  if (typeof value !== 'object' || value === null) return null
  const card = value as Record<string, unknown>
  const images = card.image_uris as Record<string, unknown> | undefined
  const [id, name, type, oracle, artist] = [text(card.id, 64), text(card.name, 200), text(card.type_line, 200), text(card.oracle_text, 2000), text(card.artist, 200)]
  const image = normalizeScryfallImageUrl(images?.normal)
  if (!id || !name || !type || oracle === null || !image || !isPlaneSet(card.set)) return null
  return { id, name, type, text: oracle, artist: artist ?? '', image, set: card.set }
}

function isKept(value: unknown): value is KeptPlanes {
  if (typeof value !== 'object' || value === null) return false
  const { cards, fetchedAt } = value as Partial<KeptPlanes>
  return Array.isArray(cards) && Number.isFinite(fetchedAt) && cards.every(isCard)
}

function isCard(value: unknown): value is PlaneCard {
  if (typeof value !== 'object' || value === null) return false
  const card = value as Record<string, unknown>
  return ['id', 'name', 'type', 'text', 'artist'].every(field => typeof card[field] === 'string')
    && normalizeScryfallImageUrl(card.image) !== null && isPlaneSet(card.set)
}

/** What this phone kept, or null. */
export function loadPlanes(storage?: Pick<Storage, 'getItem'>): KeptPlanes | null {
  try {
    const kept: unknown = JSON.parse((storage ?? localStorage).getItem(PLANES_KEY) ?? 'null')
    return isKept(kept) ? kept : null
  } catch {
    return null
  }
}

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/**
 * Asks Scryfall for every plane and phenomenon of the known sets (one search, its pages one after the other) and keeps them. Returns what
 * is kept now; throws if Scryfall couldn't be asked, which leaves what was kept before.
 */
export async function fetchPlanes({ storage = localStorage, fetcher = fetch, now = Date.now(), wait = pause }: { storage?: Store; fetcher?: typeof fetch; now?: number; wait?: (ms: number) => Promise<unknown> } = {}): Promise<KeptPlanes> {
  const cards: PlaneCard[] = []
  let url: string | null = SEARCH
  for (let page = 0; url && page < MAX_PAGES; page++) {
    if (page > 0) await wait(PAGE_PAUSE_MS)
    const response: Response = await fetcher(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (!response.ok) throw new Error(`Scryfall answered ${response.status}`)
    const payload = (await response.json()) as { data?: unknown; has_more?: unknown; next_page?: unknown }
    if (!Array.isArray(payload.data)) throw new Error('Scryfall sent no cards')
    cards.push(...payload.data.map(trim).filter((card): card is PlaneCard => card !== null))
    const next: string | null = payload.has_more === true && typeof payload.next_page === 'string' ? payload.next_page : null
    url = next?.startsWith('https://api.scryfall.com/') ? next : null
  }
  if (cards.length === 0) throw new Error('Scryfall sent no cards')
  const kept = { cards, fetchedAt: now }
  try {
    storage.setItem(PLANES_KEY, JSON.stringify(kept))
  } catch {
    // The storage is full: they are used for now and asked for again next time.
  }
  return kept
}

/** Whether the kept list should be asked for again: there is none, or it is a week old. */
export const isStale = (kept: KeptPlanes | null, now = Date.now()): boolean => kept === null || now - kept.fetchedAt >= WEEK_MS
