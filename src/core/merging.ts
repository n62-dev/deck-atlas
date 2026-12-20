import { deckName } from './deck-names'
import { listed, mergeFinder } from './merged-into'
import { sameName } from './names'
import { mayEdit, ownerOf, usesApp } from './permission'
import type { DeckRecord, GameRecord, PlayerRecord } from './records'

/**
 * Merging a player or a deck that was added twice: who may, which pairs can't be the same, and which pairs look like it. Merging sets
 * `mergedInto` on the one that goes; nothing else changes. See "Merging duplicates" in docs/data-and-sync.md.
 */

export type MergeKind = 'players' | 'decks'

/** All a merge looks at. `me` is whoever this phone belongs to, null before "Who are you?". */
export interface MergeData {
  me: string | null
  players: PlayerRecord[]
  decks: DeckRecord[]
  games: GameRecord[]
}

/** One of the two, as the comparison shows it. */
export interface Side {
  id: string
  name: string
  /** A deck's owner; empty for a player. */
  owner: string
  /** A deck's commanders, joined with +; empty for a player. */
  commanders: string
  /** The games it sat in, deleted ones aside. */
  games: number
  /** A player's decks; 0 for a deck. */
  decks: number
  /** A player who uses the app; for a deck, its owner does. */
  usesApp: boolean
  /** This phone may merge it into the other: it is changed, so it must be one this phone may change. */
  mayGo: boolean
}

/** Two players or two decks, to compare and perhaps merge. */
export interface MergePair {
  kind: MergeKind
  sides: [Side, Side]
  /** When both sat in the same game, the first time; then they are two, and can't be merged. */
  together: number | null
  /** The one picked to stay at first; null if neither may go here, or they played together. */
  stays: string | null
  /** Whose phone can merge them when this one can't: the owner who uses the app. Empty otherwise. */
  only: string
}

const recordsOf = (kind: MergeKind, data: MergeData): (PlayerRecord | DeckRecord)[] => (kind === 'players' ? data.players : data.decks)
export const kindOfId = (id: string): MergeKind => (id.startsWith('decks/') ? 'decks' : 'players')

/** The games each record sits in, after merges, as one set of game ids per record; deleted games aside. */
function seatsOf(kind: MergeKind, data: MergeData): Map<string, Set<string>> {
  const find = mergeFinder(recordsOf(kind, data))
  const seats = new Map<string, Set<string>>()
  for (const game of data.games) {
    if (game.deletedAt !== null) continue
    for (const seat of game.result.seats) {
      const id = find(kind === 'players' ? seat.player : seat.deck)
      seats.set(id, (seats.get(id) ?? new Set()).add(game.id))
    }
  }
  return seats
}

/** When the two first sat in the same game; null if never. Deleted games too: who sat together stays true. */
export function playedTogether(kind: MergeKind, a: string, b: string, data: MergeData): number | null {
  const find = mergeFinder(recordsOf(kind, data))
  const sits = (game: GameRecord, id: string) => game.result.seats.some(seat => find(kind === 'players' ? seat.player : seat.deck) === find(id))
  const both = data.games.filter(game => sits(game, a) && sits(game, b))
  return both.length ? Math.min(...both.map(game => game.playedAt)) : null
}

function sideOf(kind: MergeKind, id: string, data: MergeData, games: Map<string, Set<string>>): Side {
  const { players, decks, me } = data
  const names = new Map(players.map(player => [player.id, player.name]))
  if (kind === 'players') {
    const player = players.find(other => other.id === id)!
    const personOf = mergeFinder(players)
    return {
      id, name: player.name, owner: '', commanders: '',
      games: games.get(id)?.size ?? 0,
      decks: listed(decks).filter(deck => personOf(deck.player) === id).length,
      usesApp: usesApp(id, players),
      // A player who uses the app is never merged away: the replay would make their phone the other's owner (members version).
      mayGo: mayEdit(player, me, players) && !usesApp(id, players),
    }
  }
  const deck = decks.find(other => other.id === id)!
  const owner = ownerOf(deck, players)
  return {
    id, name: deckName(deck), owner: names.get(owner) ?? '',
    commanders: [deck.commander, deck.secondCommander].filter(Boolean).join(' + '),
    games: games.get(id)?.size ?? 0, decks: 0,
    usesApp: usesApp(owner, players),
    mayGo: mayEdit(deck, me, players),
  }
}

/** The two, side by side, with which may go and which stays at first: the one that can't go, then one that uses the app, then more games. */
export function mergePair(a: string, b: string, data: MergeData): MergePair {
  const kind = kindOfId(a)
  const find = mergeFinder(recordsOf(kind, data))
  const games = seatsOf(kind, data)
  const sides: [Side, Side] = [sideOf(kind, find(a), data, games), sideOf(kind, find(b), data, games)]
  const together = playedTogether(kind, a, b, data)
  const [x, y] = sides
  let stays: string | null = null
  if (together === null && (x.mayGo || y.mayGo)) {
    if (!y.mayGo) stays = y.id
    else if (!x.mayGo) stays = x.id
    else if (x.usesApp !== y.usesApp) stays = x.usesApp ? x.id : y.id
    else stays = y.games > x.games ? y.id : x.id
  }
  return { kind, sides, together, stays, only: onlyOf(kind, x, y) }
}

/** Whose phone can merge the two when this one can't: the one who uses the app among those that may go nowhere here. Empty otherwise. */
function onlyOf(kind: MergeKind, x: Side, y: Side): string {
  const locked = [x, y].find(side => !side.mayGo && side.usesApp)
  return !x.mayGo && !y.mayGo && locked ? (kind === 'players' ? locked.name : locked.owner) : ''
}

/** One the page's player or deck may be merged with. */
export interface Candidate {
  side: Side
  /** The same name, or for a deck the same owner: most likely the same. */
  likely: boolean
  /** When they sat in the same game; such a pair can't be merged. */
  together: number | null
  /** Neither of the two may go on this phone. */
  locked: boolean
  /** Then whose phone can merge them (MergePair's `only`); empty if no phone named. */
  only: string
}

/**
 * Whom the player or deck with this id could be the same as: every other player, likely ones first; for a deck only decks with the same
 * commander, since a commander comes from the card search and a deck added twice has the same one. Not deleted or merged ones.
 */
export function candidates(id: string, data: MergeData): { self: Side; others: Candidate[] } {
  const kind = kindOfId(id)
  const find = mergeFinder(recordsOf(kind, data))
  const games = seatsOf(kind, data)
  const self = sideOf(kind, find(id), data, games)
  const personOf = mergeFinder(data.players)
  const deck = kind === 'decks' ? data.decks.find(other => other.id === self.id)! : null
  const others = kind === 'players'
    ? listed(data.players).filter(player => player.id !== self.id)
    : listed(data.decks).filter(other => other.id !== self.id && sameName(other.commander, deck!.commander))
  const list = others
    .map(other => {
      const side = sideOf(kind, other.id, data, games)
      const likely = kind === 'players' ? sameName(side.name, self.name) : personOf((other as DeckRecord).player) === personOf(deck!.player)
      return { side, likely, together: playedTogether(kind, self.id, other.id, data), locked: !self.mayGo && !side.mayGo, only: onlyOf(kind, self, side) }
    })
    .sort((a, b) => Number(b.likely) - Number(a.likely) || a.side.name.localeCompare(b.side.name) || a.side.owner.localeCompare(b.side.owner))
  return { self, others: list }
}

/** Why `away` can't be merged into `stays` on this phone; null if it can. The screens offer only what passes, `mergeInto` checks again. */
export function mergeProblem(away: string, stays: string, data: MergeData): string | null {
  const kind = kindOfId(away)
  if (kindOfId(stays) !== kind) return 'A player merges only with a player, a deck only with a deck.'
  const records = recordsOf(kind, data)
  const [going, staying] = [records.find(record => record.id === away), records.find(record => record.id === stays)]
  if (!going || !staying) return 'This phone doesn’t have both.'
  if (!listed(records).includes(going) || !listed(records).includes(staying)) return 'One of them was merged or deleted already.'
  if (going.id === staying.id) return 'That is the same one.'
  if (kind === 'decks' && !sameName((going as DeckRecord).commander, (staying as DeckRecord).commander)) return 'Only decks with the same commander.'
  if (playedTogether(kind, away, stays, data) !== null) return 'They played in the same game, so they are two.'
  if (!mayEdit(going, data.me, data.players)) return 'Only its owner can merge it away.'
  if (kind === 'players' && usesApp(going.id, data.players)) return 'A player who uses the app can’t be merged away.'
  return null
}

/** A pair, the same whichever way round: the key under which this phone remembers that it was mentioned. */
export const pairKey = (a: string, b: string): string => [a, b].sort().join(' ')

/** The first pair of this kind that wasn't mentioned on this phone yet; null if there is none. */
export function toMention(pairs: [string, string][], kind: MergeKind, mentioned: string[]): [string, string] | null {
  return pairs.find(([a, b]) => kindOfId(a) === kind && !mentioned.includes(pairKey(a, b))) ?? null
}

/** What the merge screens need (ui/Merging.svelte), for the database of the open group: `mergeAccess` in src/db/merging.ts. */
export interface MergeAccess {
  candidates: (id: string) => Promise<{ self: Side; others: Candidate[] }>
  pair: (a: string, b: string) => Promise<MergePair>
  twins: () => Promise<[string, string][]>
  /** Merges, and returns what went wrong, or null. */
  merge: (away: string, stays: string) => Promise<string | null>
}

/**
 * Pairs that may be the same: two players with exactly the same name, two decks with the same owner and commander (the checks adding them
 * uses), which never played together. Players first, by name. For the notice that mentions one of them.
 */
export function possibleTwins(data: MergeData): [string, string][] {
  const pairs: [string, string][] = []
  const byName = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' })
  const players = listed(data.players).sort((a, b) => byName(a.name, b.name) || a.id.localeCompare(b.id))
  const personOf = mergeFinder(data.players)
  const decks = listed(data.decks).sort((a, b) => byName(a.commander, b.commander) || a.id.localeCompare(b.id))
  const look = <T extends { id: string }>(kind: MergeKind, list: T[], same: (a: T, b: T) => boolean) => {
    list.forEach((a, i) => list.slice(i + 1).forEach(b => {
      if (same(a, b) && playedTogether(kind, a.id, b.id, data) === null) pairs.push([a.id, b.id])
    }))
  }
  look('players', players, (a, b) => sameName(a.name, b.name))
  look('decks', decks, (a, b) => personOf(a.player) === personOf(b.player) && sameName(a.commander, b.commander))
  return pairs
}
