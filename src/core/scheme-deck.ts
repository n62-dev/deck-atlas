import { shuffle } from './planar-deck'
import { isOngoing, type SchemeCard } from './schemes'

/**
 * The archenemy's scheme deck (CR 904). Kept with the running game so a reload loses nothing; never with a finished game. As with planes
 * the menu's Undo doesn't take back a scheme; "Take back" in the window does, one step.
 */
export interface SchemeDeck {
  /** Card ids, the next one first; the ongoing ones aren't in it. A scheme that is done, or abandoned, goes to the bottom. */
  order: string[]
  /** The latest scheme set in motion, or null before the first. */
  latest: string | null
  /** The ongoing schemes that are face up, oldest first, each with the counters on it. */
  ongoing: { id: string; counters: number }[]
  /** The turn (`turnKey`) in which one was last set in motion: the archenemy sets one in motion in each of their turns. */
  turn: string
  /** The deck before the latest scheme or "Abandon", for "Take back". */
  before: Omit<SchemeDeck, 'before'> | null
}

type Cards = Record<string, Pick<SchemeCard, 'type'>>

export const startSchemes = (ids: string[], random: () => number = Math.random): SchemeDeck =>
  ({ order: shuffle(ids, random), latest: null, ongoing: [], turn: '', before: null })

/** Every card of the deck, for a new one with the same cards. */
export const schemesIn = (deck: SchemeDeck): string[] => [...deck.order, ...deck.ongoing.map(({ id }) => id)]

/** `deck` changed by `change`, with what it was before for "Take back". */
function step({ before: _, ...now }: SchemeDeck, change: Partial<SchemeDeck>): SchemeDeck {
  return { ...now, ...change, before: now }
}

/** Sets the next scheme in motion: an ongoing one stays face up, any other goes to the bottom once it is done. */
export function setInMotion(deck: SchemeDeck, turn: string, cards: Cards): SchemeDeck {
  const [id, ...rest] = deck.order
  if (id === undefined) return deck
  const stays = cards[id] !== undefined && isOngoing(cards[id])
  return step(deck, { order: stays ? rest : [...rest, id], ongoing: stays ? [...deck.ongoing, { id, counters: 0 }] : deck.ongoing, latest: id, turn })
}

/** Abandons an ongoing scheme: to the bottom of the deck. */
export function abandon(deck: SchemeDeck, id: string): SchemeDeck {
  if (!deck.ongoing.some(scheme => scheme.id === id)) return deck
  return step(deck, { order: [...deck.order, id], ongoing: deck.ongoing.filter(scheme => scheme.id !== id) })
}

/** "Take back": the deck as it was before the latest scheme or "Abandon". */
export const takeBack = (deck: SchemeDeck): SchemeDeck => (deck.before ? { ...deck.before, before: null } : deck)

/** Counters on an ongoing scheme: a tap adds one, a correction sets them; never below 0. */
export const withSchemeCounters = (deck: SchemeDeck, id: string, counters: number): SchemeDeck =>
  ({ ...deck, ongoing: deck.ongoing.map(scheme => (scheme.id === id ? { id, counters: Math.max(0, Math.min(999, Math.round(counters))) } : scheme)) })

/** A deck as a running game keeps it, read back after a reload; anything else is null. */
export function isSchemeDeck(value: unknown): value is SchemeDeck {
  if (typeof value !== 'object' || value === null) return false
  const { order, latest, ongoing, turn, before } = value as Partial<SchemeDeck>
  const isId = (id: unknown) => typeof id === 'string'
  return Array.isArray(order) && order.length <= 1000 && order.every(isId) && (latest === null || isId(latest)) && typeof turn === 'string'
    && Array.isArray(ongoing) && ongoing.length <= 1000 && ongoing.every(scheme => typeof scheme === 'object' && scheme !== null
      && isId(scheme.id) && Number.isInteger(scheme.counters) && scheme.counters >= 0 && scheme.counters <= 999)
    && (before === null || (typeof before === 'object' && isSchemeDeck({ ...before, before: null })))
}
