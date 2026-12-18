<script module lang="ts">
  import type { Filter } from '../../core/ranking'
  import type { RankingView } from '../../core/standings'

  /**
   * Kept while the app runs, so that the view, the filters, the open night and the "Other" group are as they were when back comes from a
   * deck's page in Atlas. `night` is the evening of the night whose games are open in Games; `other` whether "Other" is open.
   */
  const choice = $state<{ view: RankingView | 'games'; night: number | null; other: boolean } & Filter>({ view: 'players', night: null, other: false })

  /** One of Chronicle's pages above its first screen: a player's or a game's. */
  export type ChroniclePage = { player: string } | { game: string }

  /** The list of games under the pages, for a game's page opened from home's "Last game", so that back finds its list (fb-7). */
  export const showGames = () => (choice.view = 'games')
</script>

<script lang="ts">
  import { untrack } from 'svelte'
  import type { Preferences } from '../../core/preferences'
  import { standings } from '../../core/standings'
  import { db, live } from '../../db/database'
  import { readGroup } from '../../db/group'
  import { mergeAccess } from '../../db/merging'
  import { readGames } from '../../db/standings'
  import { deckArt } from '../../ui/deck-art.svelte'
  import EmptyCard from '../../ui/EmptyCard.svelte'
  import FilterButton from '../../ui/FilterButton.svelte'
  import FilterChips from '../../ui/FilterChips.svelte'
  import { offered } from '../../ui/filters'
  import Merging from '../../ui/Merging.svelte'
  import NoGroup from '../../ui/NoGroup.svelte'
  import GameList from './GameList.svelte'
  import GamePage from './GamePage.svelte'
  import PlayerPage from './PlayerPage.svelte'
  import RankList from './RankList.svelte'
  import { swipe } from './swipe'

  /**
   * Chronicle's first screen: the switch Players | Decks | Games and the filter button (table size and year, et-45) with the ranking, or
   * the list of games. See "Ranking" and "List of games" in docs/chronicle-design.md and mockups/chronicle.js. `pages` lie above it,
   * newest last and the only one shown; the first screen keeps its place underneath. `onDeck` opens a deck's page in Atlas. Merging a
   * player, and the notice about two players that may be the same (et-30), need this phone's `prefs`. Without games it offers
   * `onStartGame`, without a group the card that points to Settings (`onOpenSettings`, et-34).
   */
  let { pages = $bindable([]), onDeck, prefs, onPrefs, onOpenSettings, onStartGame }: {
    pages?: ChroniclePage[]
    onDeck: (id: string) => void
    prefs: Preferences
    onPrefs: (change: Partial<Preferences>) => void
    onOpenSettings: () => void
    onStartGame: () => void
  } = $props()
  let merging = $state<string | null>(null)
  const top = $derived(pages.at(-1))

  // undefined until it has been read; the group null without one.
  const games = live(() => readGames(db))
  const group = live(() => readGroup(db))
  // A chip that no longer occurs (another group, a deleted game) counts as not chosen.
  const filter = $derived<Filter>({
    sides: $games?.sizes.includes(choice.sides!) ? choice.sides : undefined,
    year: $games && $games.years.length > 1 && $games.years.includes(choice.year!) ? choice.year : undefined,
  })
  const shown = $derived($games && choice.view !== 'games' ? standings($games, choice.view, filter) : null)
  const count = (rows: { ranked: unknown[]; few: unknown[] } | null) => (rows ? rows.ranked.length + rows.few.length : 0)
  const total = $derived($games && choice.view !== 'games' ? count(standings($games, choice.view, {})) : 0)
  // The filter window's kinds (et-45): the table sizes that occurred, and the years once there are two.
  const kinds = $derived(offered([
    {
      label: 'Table size',
      circle: true,
      values: ($games?.sizes ?? []).map(sides => ({ key: String(sides), name: String(sides), chip: `Table of ${sides}` })),
      chosen: filter.sides === undefined ? null : String(filter.sides),
      choose: key => (choice.sides = key === null ? undefined : Number(key)),
    },
    {
      label: 'Year',
      values: $games && $games.years.length > 1 ? $games.years.map(year => ({ key: String(year), name: String(year) })) : [],
      chosen: filter.year === undefined ? null : String(filter.year),
      choose: key => (choice.year = key === null ? undefined : Number(key)),
    },
  ]))
  const unit = $derived<[string, string]>(choice.view === 'decks' ? ['deck', 'decks'] : ['player', 'players'])
  const artOf = deckArt(() => ($games ? [...$games.decks.values()] : []))

  // A sideways swipe moves between the views in the switch's order (et-48); each view keeps its own scroll position.
  const VIEWS = ['players', 'decks', 'games'] as const
  const at = $derived(VIEWS.indexOf(choice.view))
  let scroller = $state<HTMLElement>()
  let slider = $state<HTMLElement>()
  const scrolled: Partial<Record<(typeof VIEWS)[number], number>> = {}
  $effect(() => {
    const view = choice.view
    untrack(() => scroller && (scroller.scrollTop = scrolled[view] ?? 0))
  })
</script>

<div class="chronicle">
  <div class="ranking" inert={top !== undefined} bind:this={scroller} onscroll={() => (scrolled[choice.view] = scroller!.scrollTop)}
    use:swipe={{ moved: () => slider, can: step => Boolean(slider) && VIEWS[at + step] !== undefined, go: step => (choice.view = VIEWS[at + step]) }}>
    <div class="page">
      <!-- The title and the switch stay at the top while a long ranking or list scrolls (et-44, S8). -->
      <div class="top">
        <div class="head">
          <h1>Chronicle</h1>
          {#if $games?.count}
            <p class="count">{$games.count} {$games.count === 1 ? 'game' : 'games'} · {$games.nights} {$games.nights === 1 ? 'night' : 'nights'}</p>
          {/if}
        </div>
        {#if $group && $games?.count}
          <!-- The filter button only where the filters apply: the list of games always shows all. -->
          <div class="switch-row">
            <div class="kit-switch views" role="group" aria-label="Show">
              <button type="button" class="tap-area" aria-pressed={choice.view === 'players'} onclick={() => (choice.view = 'players')}>Players</button>
              <button type="button" class="tap-area" aria-pressed={choice.view === 'decks'} onclick={() => (choice.view = 'decks')}>Decks</button>
              <button type="button" class="tap-area" aria-pressed={choice.view === 'games'} onclick={() => (choice.view = 'games')}>Games</button>
            </div>
            {#if shown && kinds.length}<FilterButton {kinds} shown={count(shown)} {unit} />{/if}
          </div>
        {/if}
      </div>

      {#if $group === null}
        <NoGroup {onOpenSettings} />
      {:else if $games && !$games.count}
        <EmptyCard title="No games yet" line="Games show up here once they’re finished at the table." action="Start a game" onAction={onStartGame} />
      {:else if $games}
        <div bind:this={slider}>
          {#if choice.view === 'games'}
            <!-- Not added to the pages: two fingers on two games open one page. -->
            <GameList bind:open={choice.night} onGame={game => (pages = [{ game }])} />
          {:else if shown}
            <div class="chosen"><FilterChips {kinds} shown={count(shown)} {total} /></div>

            <!-- Players not added to the pages: two fingers on two rows open one page. -->
            <RankList view={choice.view} ranked={shown.ranked} few={shown.few} chosen={Boolean(filter.sides || filter.year)} bind:other={choice.other}
              {artOf} {onDeck} onPlayer={player => (pages = [{ player }])} />
          {/if}
        </div>
      {/if}
    </div>
  </div>
  {#if top}
    {@const onBack = () => (pages = pages.slice(0, -1))}
    {@const onPlayer = (player: string) => (pages = [...pages, { player }])}
    {#key top}
      {#if 'game' in top}
        <GamePage id={top.game} {onBack} {onDeck} {onPlayer} />
      {:else}
        <PlayerPage id={top.player} {onBack} {onDeck} {onPlayer} onMerge={id => (merging = id)} />
      {/if}
    {/key}
  {/if}
  <!-- After a merge from a player's page, the page of the one that stays (E2-1, et-37). -->
  <Merging kind="players" access={mergeAccess(db)} {prefs} {onPrefs} quiet={!top} bind:open={merging}
    onMerged={stays => { if (top && 'player' in top) pages = [...pages.slice(0, -1), { player: stays }] }} />
</div>

<style>
  .chronicle {
    position: relative;
    height: 100%;
    color: var(--text);
  }
  /* Up and down scroll; sideways is the swipe's (swipe.ts), and a view sliding out is cut at the edge. Its own layer, so that its sticky head
     stays under a player's or a game's page. */
  .ranking {
    isolation: isolate;
    height: 100%;
    overflow: hidden auto;
    touch-action: pan-y;
  }
  .page {
    max-width: 620px;
    margin: 0 auto;
    padding: 22px 18px max(24px, var(--way-room));
  }
  /* Over the page's padding, so that what scrolls under it is hidden; not on a window lower than 440 px, as the top bar. */
  .top {
    position: relative;
    z-index: 2;
    margin: -22px -18px 0;
    padding: 22px 18px 8px;
    background: var(--color-bg);
  }
  @media (min-height: 440px) {
    .top {
      position: sticky;
      top: -10px;
    }
  }
  /* The count on the title's line, smaller and grey, as Atlas's (Norman, 2026-12-18); under it where the two don't fit (Chrome's zoom). */
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 12px;
  }
  h1 {
    margin: 0;
    font-size: 1.875rem;
    font-weight: 700;
  }
  .count {
    margin: 0;
    color: var(--soft);
    font-size: 14px;
  }
  /* The kit's switch (C5), and the filter button beside it. */
  .switch-row {
    display: flex;
    gap: 8px;
    margin-top: 12px;
  }
  .views {
    flex: 1;
  }
  .chosen > :global(*) {
    margin: 4px 0 8px;
  }
</style>
