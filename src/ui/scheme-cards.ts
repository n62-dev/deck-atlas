import type { SchemeCard } from '../core/schemes'
import { fetchCards, loadCards, text, type Asking, type Kept } from './kept-cards'

/** Archenemy's scheme cards from Scryfall (kept-cards.ts): every scheme once, asked for when Archenemy is chosen on the start screen, never at a game's start. */

export const SCHEMES_KEY = 'deck-atlas-schemes'
const SEARCH = `${encodeURIComponent('layout:scheme')}&unique=cards`

export type KeptSchemes = Kept<SchemeCard>

/** A card as Scryfall sends it, trimmed; null if something the window needs is missing. */
export function trimScheme(value: unknown): SchemeCard | null {
  if (typeof value !== 'object' || value === null) return null
  const card = value as Record<string, unknown>
  const [id, name, type, oracle] = [text(card.id, 64), text(card.name, 200), text(card.type_line, 200), text(card.oracle_text, 2000)]
  return id && name && type && oracle ? { id, name, type, text: oracle } : null
}

const isCard = (value: unknown): value is SchemeCard =>
  typeof value === 'object' && value !== null && ['id', 'name', 'type', 'text'].every(field => typeof (value as Record<string, unknown>)[field] === 'string')

/** What this phone kept, or null. */
export const loadSchemes = (storage?: Pick<Storage, 'getItem'>): KeptSchemes | null => loadCards(SCHEMES_KEY, isCard, storage)

/** Asks Scryfall for the schemes and keeps them; throws if it couldn't be asked. */
export const fetchSchemes = (asking?: Asking): Promise<KeptSchemes> => fetchCards(SCHEMES_KEY, SEARCH, trimScheme, asking)
