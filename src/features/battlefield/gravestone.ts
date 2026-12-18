import { BookOpen, Droplet, Flag, HeartCrack, Skull, Sparkles, Swords } from '@lucide/svelte'
import type { KnockOutHow } from '../../core/timeline'

/**
 * What stands on the gravestone of a player who is out: the symbol of what did it, and lines of flavour text, each at most 60 characters
 * so that they fit a small tile. They are placeholders until the real ones come, from mockups/gravestone-texts.md. The line isn't saved
 * with the game.
 */
export const GRAVES: Record<KnockOutHow, { icon: typeof Skull; lines: string[] }> = {
  life: { icon: HeartCrack, lines: ['Life was a resource. It ran out.', 'Every planeswalker walks home eventually.'] },
  'commander-damage': { icon: Swords, lines: ['Slain by a legend, which is at least a story.', 'Blocked everyone except the one who mattered.'] },
  // A friend's lines (2026-12-18), the only ones for poison.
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
  'empty-library': { icon: BookOpen, lines: ['Read every book. There was no sequel.', 'The archive has closed for good.'] },
  'gave-up': { icon: Flag, lines: ['Left for a quieter plane.', 'Chose the next game.'] },
  'card-effect': { icon: Sparkles, lines: ['Read the card. It explained everything.', 'It resolved, to some regret.'] },
  other: { icon: Skull, lines: ['Nobody is quite sure what happened.'] },
}

/** The same line every time for the same grave, so it doesn't change while the game goes on. Another game or seat may get the other line. */
export const lineFor = (how: KnockOutHow, seed: number): string => GRAVES[how].lines[seed % GRAVES[how].lines.length]
