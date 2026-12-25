import { canHave, countFor, MODES, teamsInColumns, typeFor, type GameType } from '../../core/game-types'
import { DEFAULT_PREFERENCES, lifeOf, type Preferences } from '../../core/preferences'
import type { Direction } from '../../core/timeline'
import { firstChoices } from '../../core/winning'
import type { LastTable } from '../../db/running-game'
import { placesFor, teamSides } from './table-layout'

/**
 * The table on the start screen before the game starts: who sits where with which deck, and who goes first. Plain functions that
 * return a new setup. Seats run clockwise, which is also the order of the turns.
 */

export interface Seat {
  /** Ids from the group's database; null while the seat is empty. */
  player: string | null
  deck: string | null
  /** Still seated from the last game. */
  again: boolean
}

export interface Setup {
  type: GameType
  startingLife: number
  /** The life was chosen by hand, so it stays when the mode changes; otherwise it is the mode's (`lifeOf`). */
  ownLife: boolean
  planechase: boolean
  /** A seat, or null while nobody was chosen. */
  first: number | null
  /** Which way the turns go once somebody goes first; null until it was rolled: then it is rolled at Start, or picked on the table. */
  direction: Direction | null
  seats: Seat[]
}

/** Each seat's side, if the mode has teams along the long sides of the table. */
export const sidesFor = (type: GameType, count: number): number[] | undefined => (teamsInColumns(type) ? teamSides(count) : undefined)

/** The seats that may go first: in Emperor the two in the middle of their side. */
export const firstsFor = ({ type, seats }: Pick<Setup, 'type' | 'seats'>): number[] =>
  firstChoices({ sides: sidesFor(type, seats.length) ?? seats.map((_, seat) => seat), win: MODES[type].win })

/** Nobody goes first any more if it was somebody who may not: moved off an emperor's seat, or another mode. */
const withFirst = (setup: Setup): Setup =>
  setup.first === null || firstsFor(setup).includes(setup.first) ? setup : { ...setup, first: null, direction: null }

const emptySeat = (): Seat => ({ player: null, deck: null, again: false })

export const fresh = (
  count = DEFAULT_PREFERENCES.players,
  type: GameType = typeFor(DEFAULT_PREFERENCES.gameType, count),
  startingLife = lifeOf(DEFAULT_PREFERENCES, type),
): Setup => ({
  type, startingLife, ownLife: false, planechase: false, first: null, direction: null, seats: Array.from({ length: count }, emptySeat),
})

/** An empty table as Settings asks for it: its mode, its number of players and its life. */
export function freshFrom(prefs: Preferences): Setup {
  return fresh(countFor(prefs.gameType, prefs.players), prefs.gameType, lifeOf(prefs, prefs.gameType))
}

/** The table of the last game, with whoever or whatever is gone left out. */
export function fromLast(last: LastTable, players: string[], decks: string[], prefs = DEFAULT_PREFERENCES): Setup {
  const seats = last.seats.map(({ player, deck }): Seat => {
    if (!players.includes(player)) return emptySeat()
    return { player, deck: decks.includes(deck) ? deck : null, again: decks.includes(deck) }
  })
  return { ...fresh(seats.length, last.type, last.startingLife), ownLife: last.startingLife !== lifeOf(prefs, last.type), planechase: last.planechase, seats }
}

/** A starting life chosen by hand. The mode's own life is no choice of one's own: it goes on following the mode. */
export const chooseLife = (setup: Setup, startingLife: number, prefs = DEFAULT_PREFERENCES): Setup =>
  ({ ...setup, startingLife, ownLife: startingLife !== lifeOf(prefs, setup.type) })

/** "Clear table": nobody seated and nobody first; the type, the number of players, the life and Planechase stay (Norman, 2026-12-17). */
export const cleared = (setup: Setup): Setup => ({ ...setup, first: null, direction: null, seats: setup.seats.map(() => emptySeat()) })

export const isEmpty = (setup: Setup): boolean => setup.seats.every(seat => seat.player === null)

/** Every seat needs a player and a deck, because a saved game is final. */
export const isReady = (setup: Setup): boolean => setup.seats.every(seat => seat.player !== null && seat.deck !== null)

/**
 * Another number of players. Everyone keeps their place at the table; only those whose place disappears move to a free seat,
 * and whoever doesn't fit is left out. A mode that doesn't take that many may switch to one that does (`typeFor`): two players are a Duel.
 */
export function resize(setup: Setup, count: number, prefs = DEFAULT_PREFERENCES): Setup {
  if (!canHave(setup.type, count)) return setup
  return withLife(resized(setup, count), typeFor(setup.type, count), prefs)
}

/** Another mode, with the number of players it takes: this one's, or the nearest that fits. */
export function retype(setup: Setup, type: GameType, prefs = DEFAULT_PREFERENCES): Setup {
  return withLife(resized(setup, countFor(type, setup.seats.length)), type, prefs)
}

/** The same table with this mode; its life changes with it (`lifeOf`) unless somebody chose their own. */
function withLife(setup: Setup, type: GameType, prefs: Preferences): Setup {
  return withFirst({ ...setup, type, startingLife: setup.ownLife ? setup.startingLife : lifeOf(prefs, type) })
}

function resized(setup: Setup, count: number): Setup {
  const key = ({ side, row }: { side: string; row: number }) => `${side}${row}`
  const before = placesFor(setup.seats.length).map(key)
  const moving: (Seat | null)[] = [...setup.seats]
  const kept = placesFor(count).map(place => {
    const at = before.indexOf(key(place))
    const seat = at < 0 ? null : moving[at]
    if (!seat?.player) return null
    moving[at] = null
    return seat
  })
  const rest = moving.filter((seat): seat is Seat => seat?.player != null)
  const seats = kept.map(seat => seat ?? rest.shift() ?? emptySeat())
  const first = setup.first === null ? -1 : seats.indexOf(setup.seats[setup.first])
  return { ...setup, seats, first: first < 0 ? null : first, direction: first < 0 ? null : setup.direction }
}

export function swap(setup: Setup, a: number, b: number): Setup {
  const seats = [...setup.seats]
  ;[seats[a], seats[b]] = [seats[b], seats[a]]
  const first = setup.first === a ? b : setup.first === b ? a : setup.first
  return withFirst({ ...setup, seats, first })
}

/** Puts this player on the seat. Someone who sits elsewhere trades places with it. */
export function seatPlayer(setup: Setup, index: number, player: string): Setup {
  const at = setup.seats.findIndex(seat => seat.player === player)
  if (at === index) return setup
  if (at >= 0) return swap(setup, index, at)
  return replace(setup, index, { player, deck: null, again: false })
}

export const seatDeck = (setup: Setup, index: number, deck: string): Setup =>
  replace(setup, index, { ...setup.seats[index], deck, again: false })

export function clearSeat(setup: Setup, index: number): Setup {
  return setup.first === index ? { ...replace(setup, index, emptySeat()), first: null, direction: null } : replace(setup, index, emptySeat())
}

/** This seat goes first, the turns going `direction` (null: not known yet). The same seat again turns it off. */
export const setFirst = (setup: Setup, index: number, direction: Direction | null = null): Setup =>
  setup.first === index ? { ...setup, first: null, direction: null } : { ...setup, first: index, direction }

/** A whole number from 0 to below `below`, every one equally likely: from the browser's crypto source, without modulo bias. */
export function fairIndex(below: number, random: () => number = cryptoWord): number {
  const limit = 2 ** 32 - (2 ** 32 % below)
  let word = random()
  while (word >= limit) word = random()
  return word % below
}

function cryptoWord(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]
}

/** Draws which way the turns go, both equally likely. */
export const drawDirection = (random: () => number = cryptoWord): Direction => (fairIndex(2, random) === 0 ? 'clockwise' : 'counterclockwise')

/** One of these seats, each equally likely. */
export const drawSeat = (seats: number[], random: () => number = cryptoWord): number => seats[fairIndex(seats.length, random)]

/** Draws who of these seats goes first and which way the turns go, each equally likely. */
export function drawFirst(seats: number[], random: () => number = cryptoWord): { seat: number; direction: Direction } {
  return { seat: drawSeat(seats, random), direction: drawDirection(random) }
}

/**
 * Who goes first and which way as the game starts (Settings › Battlefield, Roll turn order and Roll turn direction): what the start screen
 * has, and what it hasn't is rolled now if Settings says so, without the light. Null, or a null direction, is picked on the table. Two
 * players and teams have no direction to choose: clockwise.
 */
export function firstAtStart(
  setup: Setup,
  { rollTurnOrder, rollTurnDirection }: Pick<Preferences, 'rollTurnOrder' | 'rollTurnDirection'>,
  teams: boolean,
  random: () => number = cryptoWord,
): { seat: number; direction: Direction | null } | null {
  const count = setup.seats.length
  const firsts = firstsFor(setup)
  const seat = setup.first ?? (rollTurnOrder ? firsts[fairIndex(firsts.length, random)] : null)
  if (seat === null) return null
  if (teams || count === 2) return { seat, direction: 'clockwise' }
  return { seat, direction: setup.direction ?? (rollTurnDirection ? drawDirection(random) : null) }
}

/** The arrow on the start screen turns the direction round; there is none to turn before it is known. */
export const reverse = (setup: Setup): Setup =>
  setup.direction === null ? setup : { ...setup, direction: setup.direction === 'clockwise' ? 'counterclockwise' : 'clockwise' }

/** The deck is already in use at another seat. */
export const playedAt = (setup: Setup, index: number, deck: string): number | null => {
  const at = setup.seats.findIndex((seat, i) => i !== index && seat.deck === deck)
  return at < 0 ? null : at
}

function replace(setup: Setup, index: number, seat: Seat): Setup {
  return { ...setup, seats: setup.seats.map((other, i) => (i === index ? seat : other)) }
}

/** What is open on top of the start screen. The three that need a seat are about that seat. */
export type Sheet =
  | { kind: 'life' }
  | { kind: 'player' | 'seat' | 'deck' | 'new-player' | 'new-deck'; seat: number }
