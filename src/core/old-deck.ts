import type { ArchetypeMix, DeckRecord, DeckStats } from './records'
import { isFields, numberIn, text, unknownFields, type Fields } from './old-values'

const ARCHETYPES = ['aggro', 'control', 'combo', 'midrange'] as const
const STATS = ['lands', 'creatures', 'instants_sorceries', 'avg_mana_value']
/**
 * Everything the old page writes for a deck. Left out on purpose: the account that made it (there are no accounts any
 * more) and its picture (art, art_data, art_hash; see "Importing the old Deck Atlas" in docs/data-and-sync.md).
 */
const KNOWN = [
  'id', 'area', 'player', 'createdBy', 'deletedAt', 'movedTo', 'movedArea', 'art', 'art_data', 'art_hash',
  'commander', 'label', 'theme', 'bracket', 'colors', 'mana_cost', 'type_line', 'archetype', 'game_plan', 'key_cards',
  'stats', 'artist', 'deck_url',
]

/** What an old deck says about itself. Whose it is and whether it was deleted comes from where it is in the file. */
export type OldDeckContent = Omit<DeckRecord, 'id' | 'player' | 'deletedAt' | 'mergedInto'>

export function readOldDeck(raw: Fields): OldDeckContent | null {
  const commander = text(raw.commander, 120)
  if (!commander) return null

  const mix = isFields(raw.archetype) ? raw.archetype : {}
  const stats = isFields(raw.stats) ? raw.stats : {}
  const extra = unknownFields(raw, KNOWN)
  const extraStats = unknownFields(stats, STATS)
  if (Object.keys(extraStats).length > 0) extra.stats = extraStats
  if (Object.keys(unknownFields(mix, [...ARCHETYPES, 'tempo'])).length > 0) extra.archetype = mix

  return {
    commander,
    label: text(raw.label, 40) || commander.split(/\/\/|,/)[0].trim().slice(0, 40),
    theme: text(raw.theme, 60),
    bracket: numberIn(raw.bracket, 1, 5),
    colors: [...'WUBRG'].filter(color => text(raw.colors, 10).includes(color)).join(''),
    manaCost: text(raw.mana_cost, 80),
    typeLine: text(raw.type_line, 100),
    mix: readOldMix(mix),
    gamePlan: typeof raw.game_plan === 'string' ? raw.game_plan.trim() : '',
    keyCards: Array.isArray(raw.key_cards) ? raw.key_cards.map(card => text(card, 80)).filter(Boolean) : [],
    stats: readStats(stats),
    artist: text(raw.artist, 80),
    deckUrl: webLink(raw.deck_url),
    extra,
  }
}

/**
 * Tempo was an archetype of its own until version 16 of the old page: half of it goes to aggro, half to control, an odd
 * point to control. A mix with nothing this app knows counts as midrange, the centre of the map.
 */
export function readOldMix(raw: Fields): ArchetypeMix {
  const share = (name: string) => numberIn(raw[name], 0, 1e6) ?? 0
  const tempo = share('tempo')
  const toAggro = Number.isInteger(tempo) ? Math.floor(tempo / 2) : tempo / 2
  const shares = [share('aggro') + toAggro, share('control') + tempo - toAggro, share('combo'), share('midrange')]
  const total = shares.reduce((sum, value) => sum + value, 0)
  if (total === 0) return { aggro: 0, control: 0, combo: 0, midrange: 100 }

  // Round down, then hand the missing points to the largest remainders, so it adds up to exactly 100.
  const exact = shares.map(value => (value * 100) / total)
  const whole = exact.map(Math.floor)
  const missing = 100 - whole.reduce((sum, value) => sum + value, 0)
  const byRemainder = [0, 1, 2, 3].sort((a, b) => exact[b] - whole[b] - (exact[a] - whole[a]))
  for (const index of byRemainder.slice(0, missing)) whole[index]++
  const [aggro, control, combo, midrange] = whole
  return { aggro, control, combo, midrange }
}

function readStats(stats: Fields): DeckStats {
  return {
    lands: numberIn(stats.lands, 0, 99),
    creatures: numberIn(stats.creatures, 0, 99),
    instantsSorceries: numberIn(stats.instants_sorceries, 0, 99),
    avgManaValue: numberIn(stats.avg_mana_value, 0, 20),
  }
}

/** Anything but a web address is dropped, since the app shows it as a link. */
function webLink(value: unknown): string {
  try {
    const url = new URL(text(value, 300))
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : ''
  } catch {
    return ''
  }
}
