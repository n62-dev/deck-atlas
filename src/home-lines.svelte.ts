import { whenPlayed, type LastGame } from './core/last-game'
import { db, live } from './db/database'
import { readGroupName } from './db/group'
import { lastListed, listGroups } from './db/groups'
import { readLastGame } from './db/last-game'

/**
 * What home shows besides the atlas device, kept for App.svelte: the group's name under "Deck Atlas", whether the phone has several groups
 * (then a tap on the name opens their list, et-28), and the line about the latest game.
 * The query for that game reads every game and runs again after every write, also every Wi-Fi message, so both follow the database only
 * while home is shown (docs/scaling-review.md, finding 1), and keep their last answer meanwhile.
 */
export class HomeLines {
  /** Null in no group, or until a phone that joined has the group's data. Until read, as last listed in this window (E4-6). */
  groupName = $state<string | null>(lastListed(db).find(group => group.open)?.name ?? null)
  several = $state(lastListed(db).length > 1)
  #latest = $state<LastGame | null>(null)

  /** Made while a component starts. `shown` says whether home is on the screen. */
  constructor(shown: () => boolean) {
    $effect(() => {
      if (!shown()) return
      void listGroups(db).then(groups => (this.several = groups.length > 1), () => {})
      const queries = [
        live(() => readGroupName(db)).subscribe(name => name !== undefined && (this.groupName = name)),
        live(() => readLastGame(db)).subscribe(game => game !== undefined && (this.#latest = game)),
      ]
      return () => queries.forEach(query => query.unsubscribe())
    })
  }

  /** "Last game, Friday" over "Wren won with Krenko", and the game's id; null without one. */
  get lastGame(): { id: string; when: string; text: string } | null {
    return this.#latest && { id: this.#latest.id, when: whenPlayed(this.#latest.playedAt, new Date()), text: this.#latest.text }
  }
}
