/**
 * Plane and phenomenon cards for Planechase (CR 901), as this phone keeps them from Scryfall (src/ui/plane-cards.ts). Nothing of them is
 * shared or stored with a game. Decided with Norman (docs/game-modes-research.md, et-29): one communal deck, the sets are a setting with the
 * Planechase Anthology on, and four cards that look into the planar deck are left out for now.
 */

/** One printing of a plane or phenomenon, trimmed to what the window shows. */
export interface PlaneCard {
  /** Scryfall's id of this printing. */
  id: string
  name: string
  /** "Plane — Dominaria", or "Phenomenon". */
  type: string
  /** The rules text, a paragraph per line, with symbols as {1}, {W} or {CHAOS}. */
  text: string
  artist: string
  /** Scryfall's picture (488 × 680, the card turned sideways in it). */
  image: string
  set: PlaneSet
}

export type PlaneSet = 'opca' | 'who' | 'moc'

/** The sets, in the order a name that is in several is taken from: the Anthology's pictures are sharp, March of the Machine's soft. */
export const PLANE_SETS: { set: PlaneSet; label: string; short: string; note: string }[] = [
  { set: 'opca', label: 'Planechase Anthology', short: 'Anthology', note: 'Both Planechase boxes and 6 more' },
  { set: 'who', label: 'Doctor Who', short: 'Doctor Who', note: '40 more' },
  { set: 'moc', label: 'March of the Machine Commander', short: 'March of the Machine', note: '25 more · softer pictures' },
]

export const DEFAULT_PLANE_SETS: PlaneSet[] = ['opca']

export const isPlaneSet = (value: unknown): value is PlaneSet => PLANE_SETS.some(({ set }) => set === value)

/**
 * Left out of the deck (Norman, 2026-12-17): they look into the planar deck or put two planes up at once, which the window doesn't do.
 * Noted in BACKLOG.md.
 */
export const LEFT_OUT = ['Interplanar Tunnel', 'Spatial Merging', 'Pools of Becoming', 'Stairs to Infinity']

/** The phenomenon that turns blank rolls into chaos until a player planeswalks away from a plane (its own text). */
export const CHAOTIC_AETHER = 'Chaotic Aether'

export const isPhenomenon = (card: Pick<PlaneCard, 'type'>): boolean => card.type.startsWith('Phenomenon')

/** The cards of a deck from these sets: each name once, from the first set in `PLANE_SETS` that has it, the left-out ones not at all. */
export function deckCards(cards: PlaneCard[], sets: PlaneSet[]): PlaneCard[] {
  const byName = new Map<string, PlaneCard>()
  for (const { set } of PLANE_SETS) {
    if (!sets.includes(set)) continue
    for (const card of cards) {
      if (card.set === set && !byName.has(card.name) && !LEFT_OUT.includes(card.name)) byName.set(card.name, card)
    }
  }
  return [...byName.values()]
}

/**
 * What a paragraph of a card's text is about, so the window can mark the one that matters now: its chaos ability, what happens on arriving
 * (or, for a phenomenon, on encountering it), and what happens on leaving.
 */
export type Part = 'chaos' | 'arrive' | 'leave' | null

export function partsOf(card: Pick<PlaneCard, 'name' | 'text'>): { text: string; part: Part }[] {
  return card.text.split('\n').filter(Boolean).map(text => ({
    text,
    part: /^Whenever chaos ensues/.test(text) ? 'chaos'
      : /^When(ever)? you (planeswalk to|encounter)/.test(text) ? 'arrive'
        : text.includes(`planeswalk away from ${card.name}`) ? 'leave' : null,
  }))
}

/**
 * The kind of counter a plane puts on itself ("put a scroll counter on Aretopolis"), or null. There is no paper card on the table to put a
 * die on, so the window counts them.
 */
export function counterOf(card: Pick<PlaneCard, 'name' | 'text'>): string | null {
  const escaped = card.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return card.text.match(new RegExp(`put an? ([\\w-]+) counter on ${escaped}`))?.[1] ?? null
}

/** A card's text in pieces: words, and symbols such as {1}, {W} or {CHAOS}, which the app draws as its own tokens (no Wizards symbols). */
export function piecesOf(text: string): { text: string; symbol: boolean }[] {
  return text.split(/(\{[^}]+\})/).filter(Boolean).map(piece => {
    const symbol = /^\{[^}]+\}$/.test(piece)
    return { text: symbol ? piece.slice(1, -1) : piece, symbol }
  })
}
