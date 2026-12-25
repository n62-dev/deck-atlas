import { describe, expect, it } from 'vitest'
import { gainsOf, ping } from './ping'
import { change, changeStart, resume, undo, type Running } from './running'
import { shownLife } from './table'
import { isEntry, type Entry } from './timeline'

const START = 1_000_000
const begun = (players: number, more: Entry[] = [], sides?: number[]): Running =>
  resume({ startingLife: 40, commanders: Array<number>(players).fill(1), ...(sides && { sides }) }, [{ at: 0, kind: 'first', seat: 0, direction: 'clockwise' }, ...more])
const lives = ({ table }: Running) => table.seats.map(shownLife)
const life = (at: number, seat: number, delta: number): Entry => ({ at, kind: 'life', seat, delta })

describe('ping', () => {
  it('takes 1 from every opponent and nothing else, as ordinary life changes', () => {
    for (const players of [2, 3, 4, 5, 6]) {
      const game = ping(begun(players), 0, 1, 0, START)
      expect(lives(game)).toEqual([40, ...Array<number>(players - 1).fill(39)])
      expect(game.timeline.every(isEntry)).toBe(true)
      expect(undo(game)).toEqual(begun(players))
    }
  })

  it('quick pings are one change; a slow one, or one by someone else, is its own', () => {
    let game = begun(4)
    for (const at of [0, 500, 1500]) game = ping(game, 0, 1, 0, START + at)
    expect(lives(game)).toEqual([40, 37, 37, 37])
    expect(game.timeline).toHaveLength(4)
    const slow = ping(game, 0, 1, 0, START + 5000)
    expect(lives(undo(slow))).toEqual([40, 37, 37, 37])
    const other = ping(game, 1, 1, 0, START + 1600)
    expect(lives(other)).toEqual([39, 37, 36, 36])
    expect(lives(undo(other))).toEqual([40, 37, 37, 37])
    expect(lives(undo(undo(other)))).toEqual([40, 40, 40, 40])
  })

  it('a drain gives the amount back, once or for every opponent still in', () => {
    const game = begun(4, [{ at: 1, kind: 'knock-out', seat: 3, how: 'gave-up' }])
    expect(gainsOf(game.table, 0, 3)).toEqual([3, 6])
    expect(gainsOf(begun(2).table, 0, 3)).toEqual([3])
    const drained = ping(game, 0, 3, 6, START)
    expect(lives(drained)).toEqual([46, 37, 37, 40])
    expect(lives(undo(drained))).toEqual([40, 40, 40, 40])
    // A ping right after a drain, and a drain right after a ping, are changes of their own.
    expect(lives(undo(ping(drained, 0, 1, 0, START + 100)))).toEqual([46, 37, 37, 40])
    expect(lives(undo(ping(ping(game, 0, 1, 0, START), 0, 2, 2, START + 100)))).toEqual([40, 39, 39, 40])
  })

  it('stops at 0, goes on below it for who can\'t lose, and a quick ping still joins when someone has nothing left', () => {
    const game = begun(4, [life(1, 1, -39), life(2, 2, -39), { at: 3, kind: 'cant-lose', seat: 2, on: true }])
    const twice = ping(ping(game, 0, 1, 0, START), 0, 1, 0, START + 300)
    expect(lives(twice)).toEqual([40, 0, -1, 38])
    expect(lives(undo(twice))).toEqual([40, 1, 1, 40])
  })

  it('Two-Headed Giant: the other team loses it for each player', () => {
    const game = begun(4, [], [0, 1, 1, 0])
    const drained = ping(game, 0, 3, 3, START)
    expect(gainsOf(game.table, 0, 3)).toEqual([3, 6])
    expect(lives(drained)).toEqual([43, 34, 34, 43])
    expect(lives(undo(drained))).toEqual([40, 40, 40, 40])
  })

  it('a tap on a life total never joins a ping, nor a ping a tap', () => {
    const pinged = ping(begun(4), 0, 1, 0, START)
    const tapped = change(pinged, life(START + 200, 3, -1))
    expect(lives(tapped)).toEqual([40, 39, 39, 38])
    expect(lives(undo(tapped))).toEqual([40, 39, 39, 39])
    const after = ping(change(begun(4), life(START, 1, -1)), 0, 1, 0, START + 200)
    expect(lives(undo(after))).toEqual([40, 39, 40, 40])
  })

  it('who starts and the direction rolled with it are one change', () => {
    const { timeline } = resume({ startingLife: 40, commanders: [1, 1, 1] }, [{ at: 5, kind: 'first', seat: 1, direction: 'clockwise' }, { at: 5, kind: 'first', seat: 1, direction: 'counterclockwise' }])
    expect(changeStart(timeline)).toBe(0)
    expect(changeStart([])).toBe(0)
  })
})
