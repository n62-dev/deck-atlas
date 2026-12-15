/** How a commander pairs with a second commander, derived from its oracle text. */
export type PartnerMode =
  | 'partner'
  | 'partner-with'
  | 'background'
  | 'friends-forever'
  | 'doctors-companion'
  | 'time-lord-doctor'
  | null

export interface CommanderCard {
  name: string
  imageUrl: string
  partnerMode: PartnerMode
  /** Only set when partnerMode is 'partner-with' — the exact card it pairs with. */
  partnerWithName: string | null
}

/** One seat on the start screen, until step 5c brings players and decks from the database. */
export interface PlayerConfig {
  name: string
  color: string
  commanders: CommanderCard[]
}

export const PLAYER_COLORS = [
  '#b91c1c', // red
  '#c2410c', // orange
  '#a16207', // gold
  '#15803d', // green
  '#0e7490', // cyan
  '#1d4ed8', // blue
  '#6d28d9', // violet
  '#be185d', // pink
]
