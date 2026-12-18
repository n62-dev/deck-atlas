import { BookOpen, Droplet, Flag, HeartCrack, Skull, Sparkles, Swords } from '@lucide/svelte'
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

/** The same line every time for the same grave, so it doesn't change while the game goes on. Another game or seat may get the other line. */
export const lineFor = (how: KnockOutHow, seed: number): string => GRAVES[how].lines[seed % GRAVES[how].lines.length]
