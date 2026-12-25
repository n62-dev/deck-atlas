import { describe, expect, it } from 'vitest'
import { activeFilter, deckBrackets, deckOwners, deletedDecks, findDecks, isFiltered, listDecks, NO_FILTER, type DeckFilter, type ListedDeck } from './deck-list'
import type { ArchetypeMix, DeckRecord, GameRecord, PlayerRecord } from './records'

const player = (id: string, name: string, rest: Partial<PlayerRecord> = {}) =>
  ({ id, name, deletedAt: null, mergedInto: null, ...rest }) as PlayerRecord
const mix = (aggro: number, control: number, combo: number, midrange: number): ArchetypeMix => ({ aggro, control, combo, midrange })
const deck = (id: string, owner: string, commander: string, rest: Partial<DeckRecord> = {}) =>
  ({ id, player: owner, commander, secondCommander: '', label: '', mix: null, deletedAt: null, goneAt: null, mergedInto: null, ...rest }) as DeckRecord
/** Seats as "player:deck", everyone for themselves; the winner by seat. */
const game = (seats: string[], winner: number) =>
  ({
    id: crypto.randomUUID(), playedAt: 0, deletedAt: null,
    result: {
      type: 'free-for-all', firstSeat: null, direction: null, winners: [winner],
      seats: seats.map((seat, side) => ({ player: seat.split(':')[0], deck: seat.split(':')[1], side })),
    },
  }) as GameRecord

const players = [player('ada', 'Ada'), player('brik', 'Brik'), player('cleo', 'Cleo Jötunsdottir'), player('old-ada', 'Ada', { mergedInto: 'ada' })]
const decks = [
  deck('regent', 'ada', 'Cog Regent, the Tireless', { label: 'Regent', mix: mix(10, 20, 60, 10) }),
  deck('tide', 'brik', 'Tide Warden', { mix: mix(40, 40, 10, 10) }),
  deck('pair', 'cleo', 'Thrasia, Sea Oracle', { secondCommander: 'Vorn, Ember Smith', label: 'Thrasia + Vorn', mix: mix(0, 30, 30, 40) }),
  deck('stray', 'old-ada', 'Lone Wolf'),
  deck('gone', 'ada', 'Gone Deck', { deletedAt: 5 }),
  deck('copy', 'brik', 'Tide Warden', { mergedInto: 'tide' }),
  deck('for-good', 'brik', 'Old Deck', { deletedAt: 5, goneAt: 6 }),
  deck('merged-gone', 'cleo', 'Sea Oracle', { deletedAt: 5, mergedInto: 'pair' }),
]
const games = [
  game(['ada:regent', 'brik:tide', 'cleo:pair'], 0),
  game(['ada:regent', 'brik:tide', 'cleo:pair'], 1),
  game(['ada:tide', 'brik:copy', 'cleo:pair'], 0),
]
const list = listDecks(players, decks, games)
const names = (found: ListedDeck[]) => found.map(({ deck }) => deck.label || deck.commander)
const find = (filter: Partial<DeckFilter>) => names(findDecks(list, { ...NO_FILTER, ...filter }))

describe('the list of decks', () => {
  it('has every deck once, by name, without deleted ones and those merged into another', () => {
    expect(names(list)).toEqual(['Lone Wolf', 'Regent', 'Thrasia + Vorn', 'Tide Warden'])
  })

  it('counts the games the owner played with a deck, as the deck ranking does', () => {
    const record = Object.fromEntries(list.map(({ deck, games, wins }) => [deck.id, [games, wins]]))
    // Ada's win with Brik's deck counts for her, not for the deck; the merged copy counts as the deck itself.
    expect(record).toEqual({ regent: [2, 1], tide: [3, 1], pair: [3, 0], stray: [0, 0] })
  })

  it('names the owner a player was merged into', () => {
    expect(list.find(({ deck }) => deck.id === 'stray')).toMatchObject({ owner: 'ada', ownerName: 'Ada' })
    // This phone's decks, also the one of a player merged into it; none without a player.
    const ada = listDecks(players, decks, games, 'ada').filter(({ mine }) => mine).map(({ deck }) => deck.id)
    expect(ada).toEqual(list.filter(({ owner }) => owner === 'ada').map(({ deck }) => deck.id))
    expect(ada).toContain('stray')
    expect(list.some(({ mine }) => mine)).toBe(false)
    expect(deckOwners(list)).toEqual([{ id: 'ada', name: 'Ada' }, { id: 'brik', name: 'Brik' }, { id: 'cleo', name: 'Cleo Jötunsdottir' }])
  })

  it('has the deleted decks apart, for "Deleted decks": not those deleted for good or merged into another', () => {
    const deleted = deletedDecks(players, decks, [game(['ada:gone', 'brik:tide'], 0)])
    expect(deleted).toEqual([{ deck: decks[4], owner: 'ada', ownerName: 'Ada', mine: false, games: 1, wins: 1, other: false, added: 0 }])
    expect(names(findDecks(deleted, { ...NO_FILTER, text: 'tide' }))).toEqual([])
  })

  it('counts only Free-for-all, and says of a deck that was played only in other games (Norman, 2026-12-25)', () => {
    const duel = game(['ada:regent', 'brik:tide'], 0)
    duel.result.type = 'duel'
    const row = (id: string, played: GameRecord[]) => listDecks(players, decks, played).find(({ deck }) => deck.id === id)
    expect(row('regent', [duel])).toMatchObject({ games: 0, wins: 0, other: true })
    expect(row('regent', [duel, game(['ada:regent', 'brik:tide'], 1)])).toMatchObject({ games: 1, wins: 0, other: false })
    expect(row('regent', [])).toMatchObject({ games: 0, other: false })
  })

  it('is empty in an empty group', () => {
    expect(listDecks([], [], [])).toEqual([])
    expect(deletedDecks([], [], [])).toEqual([])
    expect(findDecks([], { ...NO_FILTER, text: 'ada' })).toEqual([])
  })
})

describe('search and chips', () => {
  it('find everything until something is filtered', () => {
    expect(find({})).toEqual(names(list))
    expect(isFiltered(NO_FILTER)).toBe(false)
    expect(isFiltered({ ...NO_FILTER, text: '  ' })).toBe(false)
    expect(isFiltered({ ...NO_FILTER, style: 'combo' })).toBe(true)
    expect(isFiltered({ ...NO_FILTER, bracket: 3 })).toBe(true)
  })

  it('find by bracket, and offer only the brackets the decks have', () => {
    const withBrackets = listDecks(players, decks.map(d => ({ ...d, bracket: d.id === 'tide' ? 4 : d.id === 'pair' ? 2 : null })), games)
    expect(deckBrackets(withBrackets)).toEqual([2, 4])
    expect(deckBrackets(list)).toEqual([])
    expect(names(findDecks(withBrackets, { ...NO_FILTER, bracket: 4 }))).toEqual(['Tide Warden'])
    expect(names(findDecks(withBrackets, { ...NO_FILTER, bracket: 4, player: 'ada' }))).toEqual([])
  })

  it('let go of a player or bracket no longer in the list', () => {
    const chosen = { ...NO_FILTER, text: 'x', player: 'brik', style: 'aggro' as const, bracket: 4 }
    expect(activeFilter(list, chosen)).toEqual({ ...chosen, bracket: null })
    expect(activeFilter(list, { ...chosen, player: 'gone' })).toEqual({ ...chosen, player: null, bracket: null })
  })

  it('match the short name, both commanders, the owner and the main style', () => {
    expect(find({ text: 'regent' })).toEqual(['Regent'])
    expect(find({ text: 'tireless' })).toEqual(['Regent'])
    expect(find({ text: 'vorn' })).toEqual(['Thrasia + Vorn'])
    expect(find({ text: 'ember smith' })).toEqual(['Thrasia + Vorn'])
    expect(find({ text: 'brik' })).toEqual(['Tide Warden'])
    expect(find({ text: 'midrange' })).toEqual(['Thrasia + Vorn'])
    // A share that isn't the largest isn't the style.
    expect(find({ text: 'aggro' })).toEqual(['Tide Warden'])
  })

  it('need every word, in any order, without minding case or accents', () => {
    expect(find({ text: 'ADA combo' })).toEqual(['Regent'])
    expect(find({ text: 'combo ada' })).toEqual(['Regent'])
    expect(find({ text: 'ada control' })).toEqual([])
    expect(find({ text: '  jotun  ' })).toEqual(['Thrasia + Vorn'])
  })

  it('find an apostrophe whichever kind was typed, as the duplicate check does', () => {
    const atraxa = listDecks(players, [deck('atraxa', 'ada', "Atraxa, Praetors' Voice")], [])
    expect(names(findDecks(atraxa, { ...NO_FILTER, text: 'praetors’ voice' }))).toEqual(["Atraxa, Praetors' Voice"])
  })

  it('never match a word across two fields', () => {
    // "Oracle" ends the first commander and "Vorn" starts the second.
    expect(find({ text: 'oraclevorn' })).toEqual([])
    expect(find({ text: 'oracle vorn' })).toEqual(['Thrasia + Vorn'])
  })

  it('find a player’s decks with their chip, also those of a player merged into them', () => {
    expect(find({ player: 'ada' })).toEqual(['Lone Wolf', 'Regent'])
    expect(find({ player: 'ada', text: 'wolf' })).toEqual(['Lone Wolf'])
  })

  it('find with a style chip the decks whose largest share is that style, both on a tie', () => {
    expect(find({ style: 'combo' })).toEqual(['Regent'])
    expect(find({ style: 'aggro' })).toEqual(['Tide Warden'])
    expect(find({ style: 'control' })).toEqual(['Tide Warden'])
    expect(find({ style: 'control', player: 'ada' })).toEqual([])
    expect(find({ style: 'midrange', text: 'thrasia' })).toEqual(['Thrasia + Vorn'])
  })

  it('never find a deck without a style by its style', () => {
    expect(find({ text: 'wolf' })).toEqual(['Lone Wolf'])
    expect(find({ text: 'wolf style' })).toEqual([])
    for (const style of ['aggro', 'control', 'combo', 'midrange'] as const) expect(find({ style })).not.toContain('Lone Wolf')
  })

  it('sorts by name, the newest first or the most played first, by name on a tie, with any filter (fb-9)', () => {
    const listedStored = listDecks(players, decks, games, null, new Map([['regent', 20], ['tide', 20], ['pair', 30]]))
    const sorted = (sort: DeckFilter['sort'], rest: Partial<DeckFilter> = {}) => names(findDecks(listedStored, { ...NO_FILTER, ...rest, sort }))
    expect(sorted('name')).toEqual(['Lone Wolf', 'Regent', 'Thrasia + Vorn', 'Tide Warden'])
    // Regent and Tide Warden at the same time; Lone Wolf is from before the move.
    expect(sorted('newest')).toEqual(['Thrasia + Vorn', 'Regent', 'Tide Warden', 'Lone Wolf'])
    // Thrasia + Vorn and Tide Warden (with the copy merged into it) 3 games by their owner, by name; Regent 2; Lone Wolf none.
    expect(sorted('played')).toEqual(['Thrasia + Vorn', 'Tide Warden', 'Regent', 'Lone Wolf'])
    expect(sorted('played', { player: 'ada' })).toEqual(['Regent', 'Lone Wolf'])
    expect(isFiltered({ ...NO_FILTER, sort: 'newest' })).toBe(false)
  })
})

