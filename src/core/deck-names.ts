import type { DeckRecord } from './records'

/** What a deck is called on screen: its short name, or else its commander. */
export const deckName = ({ label, commander }: Pick<DeckRecord, 'label' | 'commander'>): string => label || commander

/** The short name a new deck starts with: the commander's name up to the comma, and with two commanders both of them. */
export function shortNameOf(commander: string, secondCommander = ''): string {
  const first = (name: string) => name.split(',')[0].trim()
  return (secondCommander ? `${first(commander)} + ${first(secondCommander)}` : first(commander)).slice(0, 40)
}

/** The commanders of a deck by first name ("Thrasios" for "Thrasios, Triton Hero"): one, or two with a partner. */
export const commanderNamesOf = ({ commander, secondCommander }: Pick<DeckRecord, 'commander' | 'secondCommander'>): string[] =>
  [commander, secondCommander].filter(Boolean).map(name => name.split(',')[0].trim())
