/**
 * Scheme cards for Archenemy (CR 904), as this phone keeps them from Scryfall (src/ui/scheme-cards.ts). As with planes nothing of them is
 * shared or stored with a game. One deck of every scheme there is, each once (Norman, 2026-12-25: the app deals them).
 */
export interface SchemeCard {
  /** Scryfall's id. */
  id: string
  name: string
  /** "Scheme" or "Ongoing Scheme". */
  type: string
  /** The rules text, a paragraph per line, with symbols as {1} or {W}. */
  text: string
}

/** It stays face up until its text says to abandon it. */
export const isOngoing = (card: Pick<SchemeCard, 'type'>): boolean => card.type.startsWith('Ongoing')

/** The text without the reminder that every ongoing scheme begins with; the window says "Ongoing scheme". */
export const schemeText = (card: Pick<SchemeCard, 'text'>): string => card.text.replace(/^\(An ongoing scheme remains face up[^)]*\)\n?/, '')

/** The kind of counter a scheme puts on itself ("put a doom counter on this scheme"), or null. */
export const schemeCounter = (card: Pick<SchemeCard, 'text'>): string | null => card.text.match(/put an? ([\w-]+) counter on this scheme/)?.[1] ?? null
