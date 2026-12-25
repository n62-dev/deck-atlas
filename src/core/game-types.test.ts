import { describe, expect, it } from 'vitest'
import {
  balanceFor, balanceTable, canHave, countFor, GAME_TYPES, guessType, hasBalance, lineFor, MAX_PLAYERS, MODES, PLAYER_COUNTS, setupFor, setupOf, typeFor,
  type ModeId,
} from './game-types'
import { resume } from './running'
import { BONUSES, isBonus } from './turn-order'
import type { Entry } from './timeline'

describe('the list of modes', () => {
  const ALL = Object.keys(MODES) as ModeId[]

  it.each(ALL)('%s makes sense', id => {
    const mode = MODES[id]
    expect(mode.counts.length).toBeGreaterThan(0)
    for (const count of mode.counts) expect(count >= 2 && count <= MAX_PLAYERS, `${count} players`).toBe(true)
    expect(mode.commanderDamage.length).toBeGreaterThan(0)
    expect(mode.poison).toBeGreaterThan(0)
    // Teams split the players evenly, and only a mode with teams shares anything.
    if (mode.teams === 'columns') for (const count of mode.counts) expect(count % 2).toBe(0)
    if (mode.teams === 'none') expect(mode.shares).toEqual([])
    // Its orb round the device on Home shows an icon drawn on 24 × 24.
    expect(mode.icon).toMatch(/^<(path|circle|rect|polygon|line)/)
    // Balance rows only for counts the mode takes, one cell per seat, only bonuses the table can show.
    for (const [count, row] of Object.entries(mode.balance)) {
      expect(mode.counts).toContain(Number(count))
      expect(row).toHaveLength(Number(count))
      for (const cell of row!) expect(cell === null || isBonus(cell)).toBe(true)
    }
  })

  it('can start every mode, and keeps the names games store', () => {
    expect(GAME_TYPES).toEqual(['free-for-all', 'duel', 'two-headed-giant', 'archenemy', 'emperor', 'star'])
    expect(ALL.filter(id => !MODES[id].built)).toEqual([])
  })

  it('offers every number of players the built modes take, and no more than 6', () => {
    expect(PLAYER_COUNTS).toEqual([2, 3, 4, 5, 6])
  })

  it('switches between Duel and Free-for-all by the number of players, and keeps Two-Headed Giant at 4', () => {
    expect(typeFor('free-for-all', 2)).toBe('duel')
    expect(typeFor('duel', 5)).toBe('free-for-all')
    expect(typeFor('free-for-all', 5)).toBe('free-for-all')
    expect(typeFor('two-headed-giant', 3)).toBe('two-headed-giant')
    expect(PLAYER_COUNTS.filter(count => canHave('two-headed-giant', count))).toEqual([4])
    expect(PLAYER_COUNTS.filter(count => canHave('free-for-all', count))).toEqual(PLAYER_COUNTS)
    expect([countFor('two-headed-giant', 6), countFor('duel', 4), countFor('free-for-all', 5)]).toEqual([4, 2, 5])
  })

  it('has turn order balance only for Free-for-all, as Norman\'s table says', () => {
    expect(GAME_TYPES.filter(hasBalance)).toEqual(['free-for-all'])
    expect(balanceFor('free-for-all', 4, true)).toEqual(['malus', null, 'scry-2', 'mana'])
    expect(balanceFor('free-for-all', 4, false)).toBeNull()
    expect(balanceFor('two-headed-giant', 4, true)).toBeNull()
  })

  it('says under the chosen type\'s orb how many play, or in how many teams', () => {
    expect([lineFor('free-for-all', 5), lineFor('duel', 2), lineFor('two-headed-giant', 4), lineFor('archenemy', 5), lineFor('emperor', 6), lineFor('star', 5)]).toEqual(['5 players', '2 players', '2 teams of 2', '1 against 4', '2 teams of 3', '5 players'])
  })

  it('has Archenemy for 4 to 6: 60 life, whoever goes first alone, and poison per player', () => {
    expect(PLAYER_COUNTS.filter(count => canHave('archenemy', count))).toEqual([4, 5, 6])
    const choices = { startingLife: 60, commanders: [1, 1, 1, 1], balance: true, commanderDamage: 'team' as const }
    expect(setupFor('archenemy', choices)).toMatchObject({ alone: true, ownPoison: true, poisonLimit: 10, commanderDamage: 'player' })
    expect(setupFor('two-headed-giant', choices)).not.toHaveProperty('ownPoison')
    expect(setupFor('free-for-all', choices)).not.toHaveProperty('alone')
  })

  it('has Star for 5, won by who is across, and Emperor for 6, whose teams share nothing', () => {
    expect(PLAYER_COUNTS.filter(count => canHave('star', count))).toEqual([5])
    expect(PLAYER_COUNTS.filter(count => canHave('emperor', count))).toEqual([6])
    const choices = (count: number) => ({ startingLife: 40, commanders: Array<number>(count).fill(1), balance: true, commanderDamage: 'team' as const })
    expect(setupFor('star', choices(5))).toMatchObject({ win: 'across', commanderDamage: 'player', poisonLimit: 10 })
    expect(setupFor('star', choices(5))).not.toHaveProperty('apart')
    expect(setupFor('emperor', choices(6))).toMatchObject({ win: 'emperor', apart: true, commanderDamage: 'player', poisonLimit: 10 })
    for (const type of ['free-for-all', 'two-headed-giant', 'archenemy'] as const) expect(setupFor(type, choices(4))).not.toHaveProperty('win')
  })

  it('tells the mode of a game kept before games kept it, from its seats', () => {
    expect([guessType(2, false), guessType(4, false), guessType(4, true), guessType(6, false)]).toEqual(['duel', 'free-for-all', 'two-headed-giant', 'free-for-all'])
  })
})

describe('every mode, without code of its own', () => {
  it.each(GAME_TYPES)('%s: a game starts with its rules, and Settings shows its balance', type => {
    const mode = MODES[type]
    for (const count of mode.counts) {
      const setup = setupFor(type, { startingLife: mode.life, commanders: Array<number>(count).fill(1), balance: true, commanderDamage: mode.commanderDamage[0] })
      expect(setup).toMatchObject({ poisonLimit: mode.poison, commanderDamage: mode.commanderDamage[0] })
      expect(setup.bonuses).toEqual(mode.balance[count])
    }
    const table = balanceTable(type)
    expect(table.counts).toEqual(Object.keys(mode.balance).map(Number))
    for (const [column, count] of table.counts.entries()) {
      const cells = table.rows.map(row => row.cells[column]).filter(cell => cell !== '')
      expect(cells).toHaveLength(count)
    }
  })

  it('a made-up mode follows from its entry: its counts, its balance and its Settings table', () => {
    const made = { ...MODES['free-for-all'], label: 'Made up', counts: [3], balance: { 3: ['scry-2', null, 'mana'] } } as const
    const saved = MODES.star
    MODES.star = { ...made, built: true }
    try {
      const setup = setupFor('star', { startingLife: 40, commanders: [1, 1, 1], balance: true, commanderDamage: 'player' })
      expect(setup.bonuses).toEqual(['scry-2', null, 'mana'])
      expect(balanceTable('star').rows.map(row => row.cells)).toEqual([['scry 2'], ['–'], ['1 mana']])
      expect(canHave('star', 3)).toBe(true)
    } finally {
      MODES.star = saved
    }
  })
})

describe('the Settings table', () => {
  it('is Norman\'s table, with the malus and its footnote', () => {
    const { counts, rows, notes } = balanceTable('free-for-all')
    expect(counts).toEqual([3, 4, 5, 6])
    expect(rows).toEqual([
      { place: '1st', cells: ['malus*', 'malus*', 'malus*', 'malus*'] },
      { place: '2nd', cells: ['scry 1', '–', '–', '–'] },
      { place: '3rd', cells: ['1 mana', 'scry 2', 'scry 1', '–'] },
      { place: '4th', cells: ['', '1 mana', 'scry 2', 'scry 1'] },
      { place: '5th', cells: ['', '', '1 mana', 'scry 2'] },
      { place: '6th', cells: ['', '', '', '1 mana'] },
    ])
    expect(notes).toEqual([`* ${BONUSES.malus.note}`])
  })
})

describe('the rules of a finished game', () => {
  const seats = (sides: number[]) => sides.map(side => ({ player: 'players/a', deck: 'decks/a', side }))
  const game = { startingLife: 40, timeline: [] as Entry[], turnOrderBalance: null, bonuses: null, commanderDamage: null }

  it('are what it saved', () => {
    const result = { type: 'free-for-all' as const, seats: seats([0, 1, 2, 3]), winners: [0], firstSeat: 0, direction: 'clockwise' as const }
    expect(setupOf({ ...game, result, turnOrderBalance: true, bonuses: ['malus', null, 'scry-2', 'mana'], commanderDamage: 'player' })).toEqual({
      startingLife: 40, commanders: [1, 1, 1, 1], sides: [0, 1, 2, 3], poisonLimit: 10, commanderDamage: 'player', bonuses: ['malus', null, 'scry-2', 'mana'],
    })
  })

  it('are the old rule for a game that saved only that turn order balance was on, and nothing when it was off', () => {
    const result = { type: 'free-for-all' as const, seats: seats([0, 1, 2]), winners: [0], firstSeat: 0, direction: 'clockwise' as const }
    expect(setupOf({ ...game, result, turnOrderBalance: true }).bonuses).toEqual([null, null, 'scry-1'])
    expect(setupOf({ ...game, result, turnOrderBalance: false }).bonuses).toBeUndefined()
    expect(setupOf({ ...game, result }).bonuses).toBeUndefined()
  })

  it('count commander damage per player in Two-Headed Giant saved before it was a choice, with its poison and sides', () => {
    const result = { type: 'two-headed-giant' as const, seats: seats([0, 1, 1, 0]), winners: [1], firstSeat: 0, direction: 'clockwise' as const }
    expect(setupOf({ ...game, startingLife: 60, result })).toMatchObject({ sides: [0, 1, 1, 0], poisonLimit: 15, commanderDamage: 'player' })
    expect(setupOf({ ...game, startingLife: 60, result, commanderDamage: 'team' }).commanderDamage).toBe('team')
  })

  it('take the number of commanders from the timeline, not from the decks of today', () => {
    const result = { type: 'free-for-all' as const, seats: seats([0, 1, 2]), winners: [0], firstSeat: null, direction: null }
    const timeline: Entry[] = [
      { at: 1, kind: 'commander-damage', seat: 0, from: 2, commander: 1, delta: 21 }, { at: 2, kind: 'commander-tax', seat: 1, commander: 1, delta: 2 },
    ]
    const setup = setupOf({ ...game, result, timeline })
    expect(setup.commanders).toEqual([1, 2, 2])
    expect(resume(setup, timeline).timeline).toEqual(timeline)
  })
})
