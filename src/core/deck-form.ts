import { plain } from './deck-list'
import { listed, mergeFinder } from './merged-into'
import type { ArchetypeMix, DeckRecord, PlayerRecord } from './records'
import { ARCHETYPES } from './styles'

/** The form for adding and changing a deck. See "Adding a deck" in docs/atlas-design.md. */

/** What the form saves. */
export type DeckValues = Pick<DeckRecord, 'player' | 'commander' | 'secondCommander' | 'label' | 'bracket' | 'mix' | 'deckUrl'>

/** What was typed and chosen. `link` may lack the https:// in front. */
export interface DeckForm {
  player: string
  commander: string
  secondCommander: string
  label: string
  bracket: number | null
  /** All 100 points given, or null for no style. */
  mix: ArchetypeMix | null
  link: string
}

/** The same name, whatever the case, accents, apostrophes and spaces: "krenko, mob boss" is "Krenko, Mob Boss". */
const sameName = (a: string, b: string) => key(a) === key(b)
const key = (name: string) => plain(name).replace(/[‘’`´]/g, "'").replace(/\s+/g, ' ').trim()

/**
 * A deck this owner already has with this commander, which a new deck most likely is. Not one that was deleted or merged into
 * another; an owner who was merged into someone else counts as that one.
 */
export function sameDeck(decks: DeckRecord[], players: PlayerRecord[], owner: string, commander: string): DeckRecord | null {
  if (!commander.trim()) return null
  const ownerOf = mergeFinder(players)
  return listed(decks).find(deck => ownerOf(deck.player) === ownerOf(owner) && sameName(deck.commander, commander)) ?? null
}

/** The link as it is kept, with https:// in front if it was left out. Empty stays empty; null if it is no web address. */
export function deckLink(text: string): string | null {
  const typed = text.trim()
  if (!typed) return ''
  // The scheme in lower case, as the field takes it (fields.ts).
  const scheme = typed.match(/^https?:\/\//i)?.[0]
  const link = scheme ? scheme.toLowerCase() + typed.slice(scheme.length) : `https://${typed}`
  if (/\s/.test(link)) return null
  try {
    return new URL(link).hostname.includes('.') ? link : null
  } catch {
    return null
  }
}

/**
 * What is saved, trimmed. The form fills in the short name (`shortNameOf`) until it is typed over; emptied, the deck goes by its commander.
 * Call it only when `deckLink` accepts the link.
 */
export function deckValues(form: DeckForm): DeckValues {
  return {
    player: form.player,
    commander: form.commander.trim(),
    secondCommander: form.secondCommander.trim(),
    label: form.label.trim(),
    bracket: form.bracket,
    mix: form.mix,
    deckUrl: deckLink(form.link) ?? '',
  }
}

/** Only the fields that differ from the deck: each field that is saved wins over what others set before, so the rest is left alone. */
export function changes(deck: DeckRecord, values: DeckValues): Partial<DeckValues> {
  return Object.fromEntries(Object.entries(values).filter(([name, value]) =>
    name === 'mix' ? !sameMix(deck.mix, values.mix) : deck[name as keyof DeckValues] !== value))
}

const sameMix = (a: ArchetypeMix | null, b: ArchetypeMix | null) => a === b || (!!a && !!b && ARCHETYPES.every(archetype => a[archetype] === b[archetype]))
