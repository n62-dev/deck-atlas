import { Map, ScrollText, Settings, Swords } from '@lucide/svelte'

/** The four areas of the app, in their order. Battlefield is the core of the atlas device; the others are portals around it. */
export type Area = 'atlas' | 'battlefield' | 'chronicle' | 'settings'

export const AREAS = [
  { id: 'atlas', label: 'Atlas', hint: 'Decks', Icon: Map },
  { id: 'battlefield', label: 'Battlefield', hint: 'Start a game', Icon: Swords },
  { id: 'chronicle', label: 'Chronicle', hint: 'Past games', Icon: ScrollText },
  { id: 'settings', label: 'Settings', hint: 'Your group', Icon: Settings },
] as const
