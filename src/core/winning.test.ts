import { describe, expect, it } from 'vitest'
import { endedIn, placesOf, wonBy } from './ending'
import { setupFor, setupOf } from './game-types'
import { lastHits } from './last-hits'
import { nightsOf } from './nights'
import { ping } from './ping'
import { otherGames, resultsOf } from './ranking'
import type { DeckRecord, GameRecord, PlayerRecord } from './records'
import { begin, change, chosenFirst, isChoosingSecond, resume, undo, type Running } from './running'
import { isActive, isAsking } from './table'
import type { Change, Entry } from './timeline'
import { emperorsOf, enemiesOf, isDraw, isDrawn, reaches } from './winning'

const choices = (count: number, sides?: number[]) => ({ startingLife: 40, commanders: Array<number>(count).fill(1), sides, balance: false, commanderDamage: 'player' as const })
/** A game somebody started, its changes one after the other, 5 s apart. */
function played(running: Running, first: number, ...changes: Change[]): Running {
  return changes.reduce((now, next) => change(now, { ...next, at: now.timeline.length * 5000 } as Entry), chosenFirst(running, first, 'clockwise', 0))
}
const out = (...seats: number[]): Change[] => seats.map(seat => ({ kind: 'knock-out', seat, how: 'gave-up' }))
const lives = ({ table }: Running) => table.seats.map(seat => seat.life)

describe('Star', () => {
  const star = (...changes: Change[]) => played(begin(setupFor('star', choices(5))), 0, ...changes)

  it('has the two across as enemies, each pair of enemies mutual', () => {
    expect([0, 1, 2, 3, 4].map(seat => enemiesOf(seat, 5))).toEqual([[2, 3], [3, 4], [4, 0], [0, 1], [1, 2]])
    for (let a = 0; a < 5; a++) for (const b of enemiesOf(a, 5)) expect(enemiesOf(b, 5)).toContain(a)
  })

  it('is won by whoever is still in with both enemies out, whatever the order (every order tried)', () => {
    const orders = (left: number[]): number[][] => (left.length ? left.flatMap(seat => orders(left.filter(other => other !== seat)).map(rest => [seat, ...rest])) : [[]])
    let shared = 0
    for (const order of orders([0, 1, 2, 3, 4])) {
      let game = star()
      let won: number[] | null = null
      let gone = 0
      while (!won) {
        game = change(game, { kind: 'knock-out', seat: order[gone++], how: 'gave-up', at: gone * 5000 })
        won = wonBy(game)
        const living = [0, 1, 2, 3, 4].filter(seat => !order.slice(0, gone).includes(seat))
        const done = living.filter(seat => enemiesOf(seat, 5).every(enemy => !living.includes(enemy)))
        expect(won ?? []).toEqual(done)
      }
      expect(gone).toBeGreaterThanOrEqual(2)
      expect(gone).toBeLessThanOrEqual(4)
      expect(isDraw(game.table, won)).toBe(false)
      if (won.length === 2) shared++
    }
    expect(shared).toBe(20) // of 120: one in six
  })

  it('goes on while the only one with both enemies out is out', () => {
    // 0 is out, then both of its enemies, who aren't its neighbours' only ones.
    expect(wonBy(star(...out(0, 2)))).toBeNull()
    expect(wonBy(star(...out(0, 2, 3)))).toBeNull()
    expect(wonBy(star(...out(0, 2, 3, 1)))).toEqual([4])
  })

  it('waits for an open "Out?", and who dies with their last enemy does not win', () => {
    const asking = star(...out(2), { kind: 'life', seat: 0, delta: -40 }, ...out(3))
    expect(wonBy(asking)).toBeNull()
    expect(wonBy(change(asking, { kind: 'still-in', seat: 0, at: 90_000 }))).toEqual([0])
    expect(wonBy(change(asking, { kind: 'knock-out', seat: 0, how: 'life', at: 90_000 }))).toBeNull()
    // And the turn, which was 0's, goes on to somebody who is in.
    const after = change(asking, { kind: 'knock-out', seat: 0, how: 'life', at: 90_000 })
    expect(after.table.seats[after.table.active!].out).toBeNull()
  })

  it('ends in the turn of the last knock-out, and both winners share the first place', () => {
    const game = star(...out(2), { kind: 'next-turn' }, ...out(4), ...out(3))
    const won = wonBy(game)!
    expect(won).toEqual([0, 1])
    expect(endedIn(game, won)).toBe(1)
    expect(placesOf(game, won).map(({ seat, place }) => [seat, place])).toEqual([[0, 1], [1, 1], [3, 3], [4, 4], [2, 5]])
  })

  it('is a draw if everyone goes at once, or anyone but two neighbours is said to have won', () => {
    const wipe = star(...[0, 1, 2, 3, 4].map((seat): Change => ({ kind: 'life', seat, delta: -40 })), ...out(0, 1, 2, 3, 4))
    expect(wonBy(wipe)).toEqual([0, 1, 2, 3, 4])
    expect(isDraw(wipe.table, [0, 1, 2, 3, 4])).toBe(true)
    expect([[0, 1], [0, 4], [0, 2], [1, 4]].map(won => isDraw(wipe.table, won))).toEqual([false, false, true, true])
  })

  it('pings everyone else, allies too', () => {
    expect(lives(ping(star(), 0, 1, 0, 60_000))).toEqual([40, 39, 39, 39, 39])
  })
})

describe('Emperor', () => {
  const SIDES = [0, 1, 1, 1, 0, 0]
  const emperor = (...changes: Change[]) => played(begin(setupFor('emperor', choices(6, SIDES))), 2, ...changes)

  it('has the emperors in the middle of their sides', () => {
    expect(emperorsOf(SIDES)).toEqual([2, 5])
    expect(emperorsOf([0, 1, 1, 0])).toEqual([])
    expect(emperorsOf([1, 1, 0, 1])).toEqual([0]) // Archenemy: asked only for a game with this rule.
  })

  it('gives everyone their own life, turn and "Out?", and asks nobody who is second', () => {
    const game = emperor({ kind: 'life', seat: 1, delta: -5 }, { kind: 'poison', seat: 3, delta: 10 })
    expect(lives(game)).toEqual([40, 35, 40, 40, 40, 40])
    expect(game.table.seats.map(isAsking)).toEqual([false, false, false, true, false, false])
    expect(isChoosingSecond(game)).toBe(false)
    expect([0, 1, 2, 3, 4, 5].filter(seat => isActive(game.table, seat))).toEqual([2])
    const turns = [1, 2, 3, 4, 5, 6].reduce<[Running, number[][]]>(([now, list]) => {
      const next = change(now, { kind: 'next-turn', at: 0 })
      return [next, [...list, [next.table.active!, next.table.turn]]]
    }, [game, []])[1]
    expect(turns).toEqual([[3, 1], [4, 1], [5, 1], [0, 1], [1, 1], [2, 2]])
  })

  it('goes on without a general, whose turn is skipped; ends with an emperor, and the whole other team wins', () => {
    const general = emperor(...out(3, 0))
    expect(wonBy(general)).toBeNull()
    expect(change(general, { kind: 'next-turn', at: 0 }).table.active).toBe(4)
    const over = change(general, { kind: 'knock-out', seat: 2, how: 'gave-up', at: 90_000 })
    expect(wonBy(over)).toEqual([0, 4, 5])
    expect(isDraw(over.table, [0, 4, 5])).toBe(false)
    expect(over.table.active).toBe(2)
    expect(endedIn(over, [0, 4, 5])).toBe(1)
    expect(placesOf(over, [0, 4, 5]).map(({ seat, place }) => [seat, place])).toEqual([[0, 1], [4, 1], [5, 1], [1, 2], [2, 2], [3, 2]])
    expect(wonBy(undo(over))).toBeNull()
  })

  it('waits for the other emperor only; both out is a draw of all six', () => {
    expect(wonBy(emperor({ kind: 'life', seat: 4, delta: -40 }, ...out(2)))).toEqual([0, 4, 5])
    const asking = emperor({ kind: 'life', seat: 5, delta: -40 }, ...out(2))
    expect(wonBy(asking)).toBeNull()
    const both = change(asking, { kind: 'knock-out', seat: 5, how: 'life', at: 90_000 })
    expect(wonBy(both)).toEqual([0, 1, 2, 3, 4, 5])
    expect(isDraw(both.table, wonBy(both)!)).toBe(true)
  })

  it('reaches two seats for an emperor and one for a general, over those still in', () => {
    const { table } = emperor()
    const all = (game: Running['table'], from: number) => [0, 1, 2, 3, 4, 5].filter(to => to !== from && reaches(game, from, to))
    expect([2, 5, 1, 3].map(from => all(table, from))).toEqual([[0, 1, 3, 4], [0, 1, 3, 4], [0, 2], [2, 4]])
    expect(lives(ping(emperor(), 2, 1, 0, 60_000))).toEqual([39, 40, 40, 40, 39, 40])
    expect(lives(ping(emperor(), 1, 1, 0, 60_000))).toEqual([39, 40, 40, 40, 40, 40])
    // With general 4 out the next one along is emperor 5.
    expect(all(emperor(...out(4)).table, 3)).toEqual([2, 5])
  })

  it('tells how a general went from their own life', () => {
    const game = emperor({ kind: 'life', seat: 1, delta: -40 }, { kind: 'knock-out', seat: 1, how: 'life' })
    expect(lastHits(game, 1)).toBe('trampled')
    expect(lastHits(game, 2)).toBeNull()
  })
})

describe('a finished game', () => {
  const players = Array.from({ length: 6 }, (_, i) => ({ id: `players/${i}`, name: `P${i}` })) as PlayerRecord[]
  const decks = players.map((player, i) => ({ id: `decks/${i}`, player: player.id, commander: `C${i}` })) as unknown as DeckRecord[]
  const game = (type: 'star' | 'emperor' | 'free-for-all', sides: number[], winners: number[]) =>
    ({ id: `games/${type}${winners}`, deletedAt: null, playedAt: 1_700_000_000_000, result: { type, seats: sides.map((side, i) => ({ player: `players/${i}`, deck: `decks/${i}`, side })), winners, firstSeat: 0, direction: 'clockwise' } }) as unknown as GameRecord

  it('is a win for both in Star, a win for three in Emperor, and a draw elsewhere', () => {
    const star = game('star', [0, 1, 2, 3, 4], [0, 4])
    const emperor = game('emperor', [0, 1, 1, 1, 0, 0], [1])
    expect([star, emperor, game('star', [0, 1, 2, 3, 4], [0, 2]), game('free-for-all', [0, 1, 2, 3, 4], [0, 4]), game('emperor', [0, 1, 1, 1, 0, 0], [0, 1])].map(one => isDrawn(one.result))).toEqual([false, false, true, true, true])
    const [night] = nightsOf([star, emperor], players, decks)
    expect(night.draws).toBe(0)
    expect(night.wins).toEqual(['P0', 'P1', 'P2', 'P3', 'P4'].map(name => ({ name, wins: 1 })))
    expect(night.games.map(line => line.teams)).toEqual(expect.arrayContaining(['3 vs 3', null]))
    const results = resultsOf([star, emperor], players, decks)
    expect(otherGames(results.filter(result => result.player === 'players/4'))).toEqual([{ name: 'Emperor', games: 1, wins: 0 }, { name: 'Star', games: 1, wins: 1 }])
  })

  it('replays with the rules of its mode', () => {
    const setup = setupFor('emperor', choices(6, [0, 1, 1, 1, 0, 0]))
    const running = played(begin(setup), 2, { kind: 'life', seat: 1, delta: -5 }, { kind: 'next-turn' }, ...out(5))
    const saved = { ...game('emperor', [0, 1, 1, 1, 0, 0], [1]), startingLife: 40, timeline: running.timeline, turnOrderBalance: false, bonuses: null, commanderDamage: 'player' as const }
    expect(resume(setupOf(saved), running.timeline).table).toEqual(running.table)
  })
})
