import { BookOpen, Droplet, Flag, Gavel, HeartCrack, Skull, Sparkles, Swords } from '@lucide/svelte'
import type { LastHits } from '../../core/last-hits'
import type { KnockOutHow } from '../../core/timeline'

/**
 * What stands on the gravestone of a player who is out: the symbol of what did it, and lines of flavour text, each at most 60 characters
 * so that they fit a small tile. Norman's picks from mockups/gravestone-texts.md (2026-12-18): Magic's lore, a friend's lines for poison.
 * The line isn't saved with the game.
 */
export const GRAVES: Record<KnockOutHow, { icon: typeof Skull; lines: string[] }> = {
  life: {
    icon: HeartCrack,
    lines: [
      'Spark extinguished',
      'Returned to the Blind Eternities',
      'Faded from the Multiverse',
      'Sent to the Underworld',
      'Claimed by Erebos',
      'Became a geist of Innistrad',
      'Laid to rest in Thraben',
      'Embalmed in Naktamun',
    ],
  },
  'commander-damage': {
    icon: Swords,
    lines: [
      'Felled in single combat',
      'Fell before the Dragonlord',
      'Conquered by a khan of Tarkir',
      'Judged by the Legion',
      'Fell before the Guildmaster',
      "Slain in the Brothers' War",
    ],
  },
  // Poison: a friend's lines; the others Magic's lore (Norman's pick, 2026-12-18; mockups/gravestone-texts.md).
  poison: {
    icon: Droplet,
    lines: [
      'Compleated',
      'Became One',
      'Made part of the machine',
      'Perfected',
      'Achieved greater Evolution',
      'Ascended',
      'Drowned in Ichor',
      'Integrated into the foodchain',
      'Synthesised',
      'Stripped of flesh',
      'Succumbed to predation',
      "Yawgmoth's child",
      'Corrupted',
    ],
  },
  'empty-library': {
    icon: BookOpen,
    lines: [
      'Memories stolen by House Dimir',
      'Thoughts scattered to the Aether',
      'Lost in the halls of Tolaria',
      'Every secret spent',
      'Erased from memory',
    ],
  },
  'gave-up': {
    icon: Flag,
    lines: [
      'Planeswalked away',
      'Left for another plane',
      'Fled into the Blind Eternities',
      'Took an Omenpath home',
      'Yielded with honour',
    ],
  },
  // Norman's picks (2026-12-24).
  'card-says-lose': {
    icon: Gavel,
    lines: [
      'A pact came due',
      'Struck out by Azorius law',
      'Fate sealed on Theros',
    ],
  },
  'card-effect': {
    icon: Sparkles,
    lines: [
      'Claimed by a demonic pact',
      'Bound by an Orzhov contract',
      "Petrified by a gorgon's gaze",
      'Doomed by the gods of Theros',
      'Unmade by a single spell',
      'Fate rewritten',
    ],
  },
  other: {
    icon: Skull,
    lines: [
      'Consumed by the Eldrazi',
      'Swallowed by the Roil',
      'Lost to the time rifts of Dominaria',
      'Fate unknown',
    ],
  },
}

/** Out by life, where the last hits say more (`last-hits.ts`): lines of their own, under the same symbol and "0 life" (Norman's picks, 2026-12-18; `devoured` 2026-12-24). */
export const LAST_HITS: Record<LastHits, string[]> = {
  burned: ['Burned', 'Scorched by dragonfire', 'Turned to ashes on Shiv', 'Fed to the Firemind', 'Lost in an Izzet experiment'],
  drained: ['Drained', 'Bled dry by the Legion of Dusk', 'Fed to the Markov line', 'Debt collected by the Orzhov', 'Soul taken by Ob Nixilis'],
  devoured: [
    'Devoured',
    'Feasted on by a Baneslayer Angel',
    'A meal for the Bloodlord of Vaasgoth',
    'Fed to a wurm',
    'Consumed',
    'Consumed by a Wurmcoil Engine',
    'Life taken by Griselbrand',
    "Strength for an angel's sword",
    'Reaped',
    'Harvested by a Baneslayer Angel',
    'Life claimed by Griselbrand',
    'Cut down by a radiant blade',
  ],
  trampled: ['Trampled', 'Overrun by the Gruul clans', 'Crushed by the gargantuans of Naya', 'Flattened by an Eldrazi titan', 'Run down by a Tarkir horde'],
}

/** What stands on a stone besides its symbol, name and turn: how they went out in words, and the line. */
export interface Epitaph { how: string; line: string }

/** The same line every time for the same grave, so it doesn't change while the game goes on. Another game or seat may get the other line. */
export function lineFor(how: KnockOutHow, seed: number, hits: LastHits | null = null): string {
  const lines = how === 'life' && hits ? LAST_HITS[hits] : GRAVES[how].lines
  return lines[seed % lines.length]
}
