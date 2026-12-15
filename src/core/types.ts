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
