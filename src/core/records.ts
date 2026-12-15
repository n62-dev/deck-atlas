/** Players and decks as the app keeps them. Games follow once docs/battlefield-design.md is approved. */

/** Whole numbers that add up to 100. */
export interface ArchetypeMix {
  aggro: number
  control: number
  combo: number
  midrange: number
}

/** Counted over the 99, without the commander. null: not known. */
export interface DeckStats {
  lands: number | null
  creatures: number | null
  instantsSorceries: number | null
  avgManaValue: number | null
}

export interface PlayerRecord {
  id: string
  name: string
  /** Milliseconds since 1970, like every time in a record. */
  createdAt: number
  /** Set instead of removing the record, so an offline phone can't bring it back. */
  deletedAt: number | null
  /** This is the same person as the player with this id, whose games and standings it joins. */
  mergedInto: string | null
  /** Fields an imported record had that this app doesn't know. */
  extra: Record<string, unknown>
}

export interface DeckRecord {
  id: string
  /** Id of the player it belongs to. */
  player: string
  commander: string
  /** Short name. */
  label: string
  theme: string
  /** Wizards' Commander Brackets, 1 to 5. */
  bracket: number | null
  /** Letters of "WUBRG" in that order; empty for colourless. */
  colors: string
  manaCost: string
  typeLine: string
  /** The deck's style; null as long as nobody entered one. */
  mix: ArchetypeMix | null
  gamePlan: string
  keyCards: string[]
  stats: DeckStats
  /** Who painted the commander's picture. */
  artist: string
  /** Link to the list on Moxfield, Archidekt or similar; empty if there is none. */
  deckUrl: string
  deletedAt: number | null
  /** This is the same deck as the one with this id, whose games and standings it joins. */
  mergedInto: string | null
  extra: Record<string, unknown>
}
