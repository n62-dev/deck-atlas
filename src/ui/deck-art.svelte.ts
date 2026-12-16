import { commanderNamesOf } from '../core/deck-names'
import type { DeckRecord } from '../core/records'
import { on } from 'svelte/events'
import { lookUpArt, type CardArt } from './card-art'

type Commanders = Pick<DeckRecord, 'commander' | 'secondCommander'>

/**
 * The commander art of the decks that `decks` gives, for a screen in Atlas: all of them looked up at once when the decks change, and again
 * when the phone comes back online, so that grey squares fill in without a reload. Call it while a component starts; it gives the pictures
 * of one deck, one for each commander that has one.
 */
export function deckArt(decks: () => Commanders[]): (deck: Commanders) => CardArt[] {
  let found = $state.raw<Record<string, CardArt>>({})
  let online = $state(0)
  $effect(() => on(window, 'online', () => online++))
  $effect(() => {
    void online
    const names = decks().flatMap(commanderNamesOf)
    let current = true
    void lookUpArt(names).then(art => current && (found = art))
    return () => (current = false)
  })
  return deck => commanderNamesOf(deck).flatMap(name => found[name] ?? [])
}
