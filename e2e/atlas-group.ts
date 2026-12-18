import type { Page } from '@playwright/test'
import { openTab, startGroup } from './phones.js'

/* A made-up group for Atlas, put straight into a phone's database. */

export type Mix = [aggro: number, control: number, combo: number, midrange: number]
const mix = (shares: Mix | null) => shares && { aggro: shares[0], control: shares[1], combo: shares[2], midrange: shares[3] }

/** Players by name, decks as [owner, commander, short name, style, bracket, second commander], games as "player:deck number" with the winner. */
export function records(players: string[], decks: [string, string, string, Mix | null, number | null, string?][], games: [string[], number][]) {
  const player = (name: string) => `players/${name.toLowerCase()}`
  const fresh = { deletedAt: null, mergedInto: null, edits: {} }
  return [
    ...players.map(name => ({ id: player(name), name, createdAt: 0, phones: {}, ...fresh })),
    ...decks.map(([owner, commander, label, shares, bracket, secondCommander = ''], index) => ({
      id: `decks/${index}`, player: player(owner), commander, secondCommander, label, mix: mix(shares), bracket, deckUrl: '', goneAt: null, ...fresh,
    })),
    ...games.map(([seats, winner], index) => ({
      id: `games/${index}`, playedAt: Date.UTC(2026, 10, 1 + index), note: '', winningMove: '', winningMoveType: null, endedAt: null, turns: null,
      startingLife: null, planechase: null, turnOrderBalance: null, timeline: null, deletedAt: null, edits: {},
      result: {
        type: 'free-for-all', firstSeat: null, direction: null, winners: [winner],
        seats: seats.map((seat, side) => ({ player: `players/${seat.split(':')[0]}`, deck: `decks/${seat.split(':')[1]}`, side })),
      },
    })),
  ]
}

export const FRIDAY = records(
  ['Wren', 'Tobin', 'Isolde', 'Caspian', 'Fenn'],
  [
    ['Wren', 'Krenko, Mob Boss', 'Krenko', [60, 0, 0, 40], 3],
    ['Wren', 'Atraxa, Praetors’ Voice', 'Atraxa', [0, 30, 20, 50], 4],
    ['Tobin', 'Atraxa, Praetors’ Voice', 'Atraxa', [10, 20, 20, 50], 3],
    ['Tobin', 'Kess, Dissident Mage', 'Kess', [0, 60, 30, 10], 4],
    ['Isolde', 'Korvold, Fae-Cursed King', 'Korvold', [5, 15, 40, 40], 4],
    ['Isolde', 'Edgar Markov', 'Edgar', [70, 0, 0, 30], 3],
    ['Caspian', 'Thrasios, Triton Hero', 'Thrasios + Tymna', [0, 20, 70, 10], 4, 'Tymna the Weaver'],
    ['Fenn', 'Yuriko, the Tiger’s Shadow', 'Yuriko', null, null],
    ['Wren', 'Lathril, Blade of the Elves', 'Lathril', null, 2],
  ],
  [
    [['wren:0', 'tobin:3', 'isolde:4', 'caspian:6'], 0],
    [['wren:0', 'tobin:3', 'isolde:4'], 2],
    [['wren:1', 'tobin:2', 'isolde:5', 'fenn:7'], 3],
    // Tobin plays Wren's Krenko and wins: that counts for him, not for the deck.
    [['tobin:0', 'wren:1', 'isolde:4'], 0],
  ]
)

/** A phone in a group with these players, decks and games. Its own player, Mira, owns no deck, except those whose ids are in `mine`. */
export async function groupWith(page: Page, records: { id: string }[], mine: string[] = []) {
  await startGroup(page, 'Mira')
  await page.evaluate(async ({ records, mine }) => {
    const idb = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('deck-atlas')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const own = idb.transaction('own').objectStore('own').get('own')
    const me = await new Promise<string>(resolve => (own.onsuccess = () => resolve(own.result.me)))
    const kinds = ['players', 'decks', 'games']
    const writing = idb.transaction(kinds, 'readwrite')
    for (const record of records) writing.objectStore(record.id.split('/')[0]).put(mine.includes(record.id) ? { ...record, player: me } : record)
    await new Promise(resolve => (writing.oncomplete = resolve))
    idb.close()
  }, { records, mine })
  // Dexie keeps what it read before and doesn't see changes made beside it.
  await page.reload()
  await openTab(page, 'Atlas')
}
