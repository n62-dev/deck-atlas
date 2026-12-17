import type { DeckRecord } from './records'

/**
 * What a deck is called on screen: its short name, or else its commander. A deck deleted for good without games is wiped; a game that
 * reaches this phone with it later shows "Deleted deck".
 */
export const deckName = ({ label, commander }: Pick<DeckRecord, 'label' | 'commander'>): string => label || commander || 'Deleted deck'

/** A commander's name up to the comma: "Thrasios" for "Thrasios, Triton Hero". */
export const firstNameOf = (name: string): string => name.split(',')[0].trim()

/** The short name a new deck starts with: the commander's first name, and with two commanders both of them. */
export function shortNameOf(commander: string, secondCommander = ''): string {
  return (secondCommander ? `${firstNameOf(commander)} + ${firstNameOf(secondCommander)}` : firstNameOf(commander)).slice(0, 40)
}

/** The commanders of a deck by their full names, as Scryfall knows them: one, or two with a partner. */
export const commanderNamesOf = ({ commander, secondCommander }: Pick<DeckRecord, 'commander' | 'secondCommander'>): string[] =>
  [commander, secondCommander].map(name => name.trim()).filter(Boolean)
