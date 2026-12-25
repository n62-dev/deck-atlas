import { CHAOTIC_AETHER, isPhenomenon, type PlaneCard } from './planes'

/**
 * The table's one planar deck in a game with Planechase (CR 901.15), and its die. Kept with the running game so a reload loses nothing; never
 * with a finished game. The menu's Undo doesn't take back rolls or planeswalks (Norman, 2026-12-17); "Back to …" takes back the latest
 * planeswalk until the next roll.
 */

/** A face of the planar die: four blank, one chaos, one planeswalk (CR 901.3a). */
export type Face = 'blank' | 'chaos' | 'planeswalk'

export interface PlanarDeck {
  /** Card ids, the current plane first. Planeswalking puts it at the bottom: the end of the list (CR 701.31). */
  order: string[]
  /** How many cards have been turned up since the deck was shuffled, the current one included. */
  seen: number
  /** The deck was just shuffled again, as every card had been turned up: the window says so once. */
  shuffled: boolean
  /** Rolls in the turn `turn` (`turnKey`); the next one costs that much (CR 901.9). Another turn starts again from free. */
  rolls: number
  turn: string
  /** The latest roll in this turn, or null. */
  face: Face | null
  /** Chaotic Aether was encountered: blank rolls are chaos until a player planeswalks away from a plane. */
  aether: boolean
  /** Counters on the current plane (Aretopolis's scroll counters and the like); they go with it. */
  counters: number
  /** The deck before the latest planeswalk, for "Back to …"; gone with the next roll. */
  before: Omit<PlanarDeck, 'before'> | null
}

type Cards = Record<string, Pick<PlaneCard, 'name' | 'type'>>
type Random = () => number

/** The turn a roll belongs to: the round and whose turn it is, so End turn starts again from free, and taking it back brings the count back. */
export const turnKey = (turn: number, active: number | null): string => `${turn}:${active ?? '-'}`

export function shuffle(ids: string[], random: Random): string[] {
  const order = [...ids]
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}

const phenomenon = (cards: Cards, id: string | undefined) => id !== undefined && cards[id] !== undefined && isPhenomenon(cards[id])

/**
 * A shuffled deck of these cards. The first card turned up is a plane: phenomena on top go to the bottom (CR 901.5). An empty list is a deck
 * with no cards (nothing kept on this phone): the die still works.
 */
export function startDeck(ids: string[], cards: Cards, random: Random = Math.random): PlanarDeck {
  const order = shuffle(ids, random)
  for (let i = 0; i < order.length && phenomenon(cards, order[0]); i++) order.push(order.shift()!)
  return { order, seen: order.length > 0 ? 1 : 0, shuffled: false, rolls: 0, turn: '', face: null, aether: false, counters: 0, before: null }
}

export const currentOf = (deck: PlanarDeck): string | null => deck.order[0] ?? null

/** What the next roll costs, in mana: free the first time in a turn, then one more each time (CR 901.9). */
export const costOf = (deck: PlanarDeck, turn: string): number => (deck.turn === turn ? deck.rolls : 0)

/** The latest roll, if it was in this turn. */
export const faceOf = (deck: PlanarDeck, turn: string): Face | null => (deck.turn === turn ? deck.face : null)

/** Rolls the die. A blank is chaos while Chaotic Aether's rule holds. */
export function roll(deck: PlanarDeck, turn: string, random: Random = Math.random): PlanarDeck {
  const side = Math.floor(random() * 6)
  const face: Face = side === 0 ? 'chaos' : side === 1 ? 'planeswalk' : deck.aether ? 'chaos' : 'blank'
  return { ...deck, rolls: costOf(deck, turn) + 1, turn, face, shuffled: false, before: null }
}

/**
 * Planeswalks: the current card goes to the bottom and the next one is turned up. Once every card has been turned up the deck is shuffled
 * again, with the card just left not first. Leaving a plane ends Chaotic Aether's rule; arriving at Chaotic Aether starts it.
 */
export function planeswalk(deck: PlanarDeck, cards: Cards, random: Random = Math.random): PlanarDeck {
  if (deck.order.length === 0) return deck
  const { before: _, ...now } = deck
  const left = deck.order[0]
  let order = [...deck.order.slice(1), left]
  let seen = deck.seen + 1
  let shuffled = false
  if (seen > order.length) {
    order = shuffle(order, random)
    if (order.length > 1 && order[0] === left) order.push(order.shift()!)
    seen = 1
    shuffled = true
  }
  const aether = cards[order[0]]?.name === CHAOTIC_AETHER || (deck.aether && phenomenon(cards, left))
  return { ...deck, order, seen, shuffled, face: null, aether, counters: 0, before: now }
}

/** "Back to …": the deck as it was before the latest planeswalk, with this turn's rolls as they are now. */
export function back(deck: PlanarDeck): PlanarDeck {
  if (!deck.before) return deck
  return { ...deck.before, rolls: deck.rolls, turn: deck.turn, face: null, shuffled: false, before: null }
}

/** Counters on the current plane: a tap adds one, a correction sets them; never below 0. */
export const withCounters = (deck: PlanarDeck, counters: number): PlanarDeck => ({ ...deck, counters: Math.max(0, Math.min(999, Math.round(counters))) })

/** A deck as a running game keeps it, read back after a reload; anything else is null. */
export function isPlanarDeck(value: unknown): value is PlanarDeck {
  if (typeof value !== 'object' || value === null) return false
  const deck = value as Partial<PlanarDeck>
  const count = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 9999
  const fields = Array.isArray(deck.order) && deck.order.length <= 1000 && deck.order.every(id => typeof id === 'string')
    && count(deck.seen) && typeof deck.shuffled === 'boolean' && count(deck.rolls) && typeof deck.turn === 'string'
    && (deck.face === null || deck.face === 'blank' || deck.face === 'chaos' || deck.face === 'planeswalk')
    && typeof deck.aether === 'boolean' && count(deck.counters)
  return fields && (deck.before === null || isPlanarDeck({ ...deck.before, before: null }))
}
