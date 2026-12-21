import type { Browser, Page } from '@playwright/test'
import { FakeRelay } from './fake-relay.js'
import { joinGroup, openTab, phone, startGroup } from './phones.js'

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

/**
 * The records as a starting file (what the moving script makes): no `edits` or `phones`, each with the time of its newest edit. Its players are those of `records`,
 * and `me`, who owns no deck except those whose ids are in `mine`.
 */
export function startingFile(records: { id: string }[], me = 'Mira', mine: string[] = []): object {
  const own = (record: { id: string }) => (mine.includes(record.id) ? { ...record, player: `players/${me.toLowerCase()}` } : record)
  const plain = ({ id, edits: _edits, phones: _phones, ...fields }: Record<string, unknown>) => ({ id: id as string, time: 1, fields })
  const id = `players/${me.toLowerCase()}`
  const mira = records.some(record => record.id === id) ? [] : [{ id, name: me, createdAt: 0, deletedAt: null, mergedInto: null }]
  const record = [...mira, ...records.map(own)]
  return { format: 'deck-atlas-start/1', suite: 1, records: record.map(entry => plain(entry as Record<string, unknown>)) }
}

/** A phone in a group with these players, decks and games. Its own player, Mira (or `me`, a player in `records`), owns no deck, except those whose ids are in `mine`. */
export async function groupWith(page: Page, records: { id: string }[], mine: string[] = [], me = 'Mira') {
  await startGroup(page, me, 'Friday table', { file: startingFile(records, me, mine), me })
  await openTab(page, 'Atlas')
}

/**
 * As `groupWith`, and the players in `usesApp` (ids) each have a phone on the list too, which joined by the two codes: so they "use the app", and only they change their decks.
 * The phones are opened here and stay open until the test ends. Needs Chromium: the phones meet over a fake relay.
 */
export async function groupWithApps(browser: Browser, records: { id: string; name?: string }[], usesApp: string[], mine: string[] = [], me = 'Mira'): Promise<Page> {
  const relay = new FakeRelay()
  const page = await phone(browser, relay.serve.bind(relay))
  await groupWith(page, records, mine, me)
  for (const id of usesApp) {
    const name = records.find(record => record.id === id)!.name!
    await joinGroup(page, await phone(browser, relay.serve.bind(relay)), name)
  }
  await openTab(page, 'Atlas')
  return page
}
