import { isPlaneSet, PLANE_SETS, type PlaneCard } from '../core/planes'
import { normalizeScryfallImageUrl } from '../core/security'
import { fetchCards, loadCards, text, type Asking, type Kept } from './kept-cards'

export { isStale, WEEK_MS } from './kept-cards'

/**
 * Planechase's cards from Scryfall (docs/game-modes-research.md, "Planechase cards"; kept-cards.ts): one search for the planes and phenomena
 * of every set the app knows. Asked for when Planechase is switched on at the start screen, on Settings › Battlefield › Planechase and by its
 * Download planes or Refresh, never at a game's start.
 */

export const PLANES_KEY = 'deck-atlas-planes'
const SEARCH = `${encodeURIComponent(`layout:planar (${PLANE_SETS.map(({ set }) => `set:${set}`).join(' or ')})`)}&unique=prints`

export type KeptPlanes = Kept<PlaneCard>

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

function isCard(value: unknown): value is PlaneCard {
  if (typeof value !== 'object' || value === null) return false
  const card = value as Record<string, unknown>
  return ['id', 'name', 'type', 'text', 'artist'].every(field => typeof card[field] === 'string')
    && normalizeScryfallImageUrl(card.image) !== null && isPlaneSet(card.set)
}

/** What this phone kept, or null. */
export const loadPlanes = (storage?: Pick<Storage, 'getItem'>): KeptPlanes | null => loadCards(PLANES_KEY, isCard, storage)

/** Asks Scryfall for every plane and phenomenon of the known sets and keeps them; throws if it couldn't be asked. */
export const fetchPlanes = (asking?: Asking): Promise<KeptPlanes> => fetchCards(PLANES_KEY, SEARCH, trim, asking)
