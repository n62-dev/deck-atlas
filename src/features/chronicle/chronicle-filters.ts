import { deckName } from '../../core/deck-names'
import type { GameFilter } from '../../core/nights'
import type { Filter } from '../../core/ranking'
import type { Games, RankingSort, RankingView } from '../../core/standings'
import { keysOf, offered, type FilterKind } from '../../ui/filters'

/**
 * Chronicle's filter window: its kinds and what applies of them. See "Filters and sorting" in docs/chronicle-design.md. The ranking (Players
 * and Decks) has Table size (several), Year and Sort; Games its own Player, Deck, Table size (several) and Year (fb-9). A chip that no
 * longer occurs (another group, a deleted game) counts as not chosen.
 */

/** What Chronicle keeps while the app runs: the view, the open night, whether "Other" is open, and the filters. */
export interface Choice {
  view: RankingView | 'games'
  night: number | null
  other: boolean
  ranking: Filter
  sort: RankingSort
  games: GameFilter
}

export const firstChoice = (): Choice => ({ view: 'players', night: null, other: false, ranking: {}, sort: 'rate', games: {} })

const yearOf = (games: Games, year: number | undefined) => (games.years.length > 1 && games.years.includes(year!) ? year : undefined)
const sizesOf = (offered: number[], sizes: number[] | undefined) => (sizes ?? []).filter(size => offered.includes(size))

export const rankingFilter = (games: Games, { ranking }: Choice): Filter =>
  ({ sides: sizesOf(games.sizes, ranking.sides), year: yearOf(games, ranking.year) })

export const gameFilter = (games: Games, { games: { player, deck, tables, year } }: Choice): GameFilter => ({
  player: games.results.some(result => result.player === player) ? player : undefined,
  deck: games.results.some(result => result.deck === deck) ? deck : undefined,
  tables: sizesOf(games.tables, tables),
  year: yearOf(games, year),
})

const sizeKind = (sizes: number[], chosen: number[], choose: (sizes: number[]) => void): FilterKind => ({
  label: 'Table size',
  circle: true,
  many: true,
  values: sizes.map(size => ({ key: String(size), name: String(size), chip: `Table of ${size}` })),
  chosen: chosen.map(String),
  choose: keys => choose(keys.map(Number)),
})

const yearKind = (games: Games, chosen: number | undefined, choose: (year: number | undefined) => void): FilterKind => ({
  label: 'Year',
  values: games.years.length > 1 ? games.years.map(year => ({ key: String(year), name: String(year) })) : [],
  chosen: keysOf(chosen),
  choose: ([key]) => choose(key === undefined ? undefined : Number(key)),
})

/** The ranking's kinds. Sorting by games played keeps the places of the win rate. */
export function rankingKinds(games: Games, choice: Choice): FilterKind[] {
  const { sides, year } = rankingFilter(games, choice)
  const set = (change: Filter) => (choice.ranking = { ...choice.ranking, ...change })
  return offered([
    sizeKind(games.sizes, sides!, sides => set({ sides })),
    yearKind(games, year, year => set({ year })),
    {
      label: 'Sort',
      sort: 'rate',
      values: [{ key: 'rate', name: 'Win rate' }, { key: 'games', name: 'Games played', chip: 'Most games first' }],
      chosen: keysOf(choice.sort === 'rate' ? null : choice.sort),
      choose: ([key]) => (choice.sort = (key ?? 'rate') as RankingSort),
    },
  ])
}

/** Games' kinds: the players and decks that played, by name, then table size and year. */
export function gameKinds(games: Games, choice: Choice): FilterKind[] {
  const { player, deck, tables, year } = gameFilter(games, choice)
  const set = (change: GameFilter) => (choice.games = { ...choice.games, ...change })
  const named = (ids: string[], nameOf: (id: string) => string) =>
    [...new Set(ids)].map(key => ({ key, name: nameOf(key) })).sort((a, b) => a.name.localeCompare(b.name))
  const deckOf = (id: string) => games.decks.get(id)
  return offered([
    {
      label: 'Player',
      values: named(games.results.map(result => result.player), id => games.names.get(id) ?? ''),
      chosen: keysOf(player),
      choose: ([key]) => set({ player: key }),
    },
    {
      label: 'Deck',
      values: named(games.results.map(result => result.deck), id => (deckOf(id) ? deckName(deckOf(id)!) : '')),
      chosen: keysOf(deck),
      choose: ([key]) => set({ deck: key }),
    },
    sizeKind(games.tables, tables!, tables => set({ tables })),
    yearKind(games, year, year => set({ year })),
  ])
}
