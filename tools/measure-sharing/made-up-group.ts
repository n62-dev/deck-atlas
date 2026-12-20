import type { Edit, Stored } from '../../src/core/merge'
import type { Change, Entry } from '../../src/core/timeline'

/**
 * A made-up group for measuring: 10 players, 60 decks and as many long games as asked, about 150 a year back from December 2026.
 * The same every time, so measurements can be compared. Nothing here is the group's real data.
 */
export function madeUpGroup(games: number): Stored[] {
  const random = seeded(games)
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]
  const end = new Date('2026-12-18T23:00:00').getTime()
  const start = end - Math.ceil(games / 150) * 365 * 24 * 3600_000
  const at = (time: number, byOwner = false) => ({ time, byOwner })
  const edits = (names: string[], edit: Edit) => Object.fromEntries(names.map(name => [name, edit]))
  const id = (kind: string, index: number) => `${kind}/${(index * 2654435761 % 2 ** 32).toString(16).padStart(8, '0')}-made-up-${index}`

  const players = Array.from({ length: 10 }, (_, index) => ({
    id: id('players', index), name: `Player ${index + 1}`, createdAt: start, phones: index < 5 ? { [`made-up-${index}`]: true } : {}, deletedAt: null, mergedInto: null,
    edits: edits(['name', 'createdAt', 'phones', 'deletedAt', 'mergedInto'], at(start)),
  }))
  const decks = Array.from({ length: 60 }, (_, index) => {
    const aggro = 5 * Math.floor(random() * 10)
    return {
      id: id('decks', index), player: players[index % players.length].id, commander: `Made-up Commander ${index + 1}`, secondCommander: '',
      label: '', bracket: 1 + Math.floor(random() * 4), mix: { aggro, control: 30, combo: 70 - aggro - 10, midrange: 10 }, deckUrl: '', description: '',
      deletedAt: null, goneAt: null, mergedInto: null,
      edits: {
        ...edits(['player', 'commander', 'secondCommander', 'label', 'deckUrl', 'deletedAt', 'mergedInto'], at(start)),
        ...edits(['bracket', 'mix'], at(start + index * 3600_000, index % 2 === 0)),
      },
    }
  })

  const all: Stored[] = [...players, ...decks] as Stored[]
  for (let index = 0; index < games; index++) {
    const playedAt = start + Math.floor(((end - start) * index) / games)
    const count = pick([3, 4, 4, 4, 5])
    const seated = [...players].sort(() => random() - 0.5).slice(0, count)
    const seats = seated.map((player, side) => ({ player: player.id, deck: pick(decks.filter(deck => deck.player === player.id)).id, side }))
    const timeline = aTimeline(count, playedAt, random)
    const winner = seats.findIndex((_, seat) => !timeline.some(entry => entry.kind === 'knock-out' && entry.seat === seat))
    const endedAt = timeline.at(-1)!.at
    const game = {
      id: id('games', index),
      result: { type: 'free-for-all', seats, winners: [winner], firstSeat: 0, direction: 'clockwise' },
      playedAt, note: index % 7 === 0 ? 'A long night, and a close one at the end.' : '', winningMove: index % 3 === 0 ? 'Combat damage' : '',
      winningMoveType: null, endedAt, turns: timeline.filter(entry => entry.kind === 'next-turn').length / count + 1, startingLife: 40,
      planechase: false, turnOrderBalance: false, bonuses: null, commanderDamage: 'player', timeline, deletedAt: null, goneAt: null,
    }
    const names = Object.keys(game).filter(name => name !== 'id')
    all.push({ ...game, edits: { ...edits(names, at(endedAt)), ...(game.winningMove ? edits(['winningMove'], at(endedAt + 600_000)) : {}) } } as Stored)
  }
  return all
}

/** About 12 turns round the table with life lost every turn, some commander damage and poison, until all but the first seat are out. */
function aTimeline(count: number, playedAt: number, random: () => number): Entry[] {
  let time = playedAt
  const entries: Entry[] = []
  const add = (entry: Change) => entries.push({ at: (time += 20_000 + Math.floor(random() * 40_000)), ...entry } as Entry)
  add({ kind: 'first', seat: 0, direction: 'clockwise' })
  const life = Array<number>(count).fill(40)
  for (let turn = 0; turn < 12 * count; turn++) {
    const seat = turn % count, target = (seat + 1 + Math.floor(random() * (count - 1))) % count
    const delta = Math.min(life[target], 1 + Math.floor(random() * 6))
    if (life[target] > 0) {
      if (turn % 5 === 0) add({ kind: 'commander-damage', seat: target, from: seat, commander: 0, delta })
      else if (turn % 11 === 0) add({ kind: 'poison', seat: target, delta: 1 })
      else add({ kind: 'life', seat: target, delta: -delta })
      if (random() < 0.4) add({ kind: 'life', seat: seat, delta: 1 + Math.floor(random() * 3) })
      life[target] -= delta
    }
    add({ kind: 'next-turn' })
  }
  for (let seat = 1; seat < count; seat++) add({ kind: 'knock-out', seat, how: 'life' })
  return entries
}

/** Random numbers that are the same for the same seed. */
function seeded(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1103515245 + 12345) % 2 ** 31
    return state / 2 ** 31
  }
}
