/** How a commander pairs with a second commander, derived from its oracle text. */
export type PartnerMode =
  | 'partner'
  | 'partner-with'
  | 'background'
  | PartnerKind
  | 'doctors-companion'
  | 'time-lord-doctor'
  | null

/** Partner of a kind, as printed: "Partner—Friends forever", "Partner—Survivors". It pairs only with a card of the same kind. */
export type PartnerKind = `Partner—${string}`

export interface CommanderCard {
  name: string
  imageUrl: string
  partnerMode: PartnerMode
}
