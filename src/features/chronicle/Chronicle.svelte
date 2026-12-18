<script module lang="ts">
  import type { Filter } from '../../core/ranking'
  import type { RankingView } from '../../core/standings'

  /**
   * Kept while the app runs, so that the view, the chips, the open night and the "Other" group are as they were when back comes from a
   * deck's page in Atlas. `night` is the evening of the night whose games are open in Games; `other` whether "Other" is open.
   */
  const choice = $state<{ view: RankingView | 'games'; night: number | null; other: boolean } & Filter>({ view: 'players', night: null, other: false })

  /** One of Chronicle's pages above its first screen: a player's or a game's. */
  export type ChroniclePage = { player: string } | { game: string }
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
  import { edgeFade } from '../../ui/edge-fade'
  import EmptyCard from '../../ui/EmptyCard.svelte'
  import Merging from '../../ui/Merging.svelte'
  import NoGroup from '../../ui/NoGroup.svelte'
  import GameList from './GameList.svelte'
  import GamePage from './GamePage.svelte'
  import PlayerPage from './PlayerPage.svelte'
  import RankList from './RankList.svelte'
  import { swipe } from './swipe'

  /**
   * Chronicle's first screen: the switch Players | Decks | Games, the chips for table size and year with the ranking, or the list of games.
   * See "Ranking" and "List of games" in docs/chronicle-design.md and mockups/chronicle.js. `pages` lie above it, newest last and the only
   * one shown; the first screen keeps its place underneath. `onDeck` opens a deck's page in Atlas. Merging a player, and the notice about
   * two players that may be the same (et-30), need this phone's `prefs`. Without games it offers `onStartGame`, without a group the card
   * that points to Settings (`onOpenSettings`, et-34).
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

{#snippet chip(label: string, pressed: boolean, onclick: () => void)}
  <button type="button" class="tap-area chip" aria-pressed={pressed} {onclick}>{label}</button>
{/snippet}

<div class="chronicle">
  <div class="ranking" inert={top !== undefined} bind:this={scroller} onscroll={() => (scrolled[choice.view] = scroller!.scrollTop)}
    use:swipe={{ moved: () => slider, can: step => Boolean(slider) && VIEWS[at + step] !== undefined, go: step => (choice.view = VIEWS[at + step]) }}>
    <div class="page">
      <div class="head">
        <h1>Chronicle</h1>
        {#if $games?.count}
          <p class="count">{$games.count} {$games.count === 1 ? 'game' : 'games'} · {$games.nights} {$games.nights === 1 ? 'night' : 'nights'}</p>
        {/if}
      </div>

      {#if $group === null}
        <NoGroup {onOpenSettings} />
      {:else if $games && !$games.count}
        <EmptyCard title="No games yet" line="Games show up here once they’re finished at the table." action="Start a game" onAction={onStartGame} />
      {:else if $games}
        <div class="views" role="group" aria-label="Show">
          <button type="button" class="tap-area" aria-pressed={choice.view === 'players'} onclick={() => (choice.view = 'players')}>Players</button>
          <button type="button" class="tap-area" aria-pressed={choice.view === 'decks'} onclick={() => (choice.view = 'decks')}>Decks</button>
          <button type="button" class="tap-area" aria-pressed={choice.view === 'games'} onclick={() => (choice.view = 'games')}>Games</button>
        </div>
        <div bind:this={slider}>
          {#if choice.view === 'games'}
            <!-- Not added to the pages: two fingers on two games open one page. -->
            <GameList bind:open={choice.night} onGame={game => (pages = [{ game }])} />
          {:else if shown}
            <div class="chips" role="group" aria-label="Table size" use:edgeFade>
              {@render chip('All tables', filter.sides === undefined, () => (choice.sides = undefined))}
              {#each $games.sizes as sides (sides)}
                {@render chip(`Table of ${sides}`, filter.sides === sides, () => (choice.sides = sides))}
              {/each}
            </div>
            {#if $games.years.length > 1}
              <div class="chips" role="group" aria-label="Year" use:edgeFade>
                {@render chip('All years', filter.year === undefined, () => (choice.year = undefined))}
                {#each $games.years as year (year)}
                  {@render chip(String(year), filter.year === year, () => (choice.year = year))}
                {/each}
              </div>
            {/if}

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
  /* Up and down scroll; sideways is the swipe's (swipe.ts), and a view sliding out is cut at the edge. */
  .ranking {
    height: 100%;
    overflow: hidden auto;
    touch-action: pan-y;
  }
  .page {
    max-width: 620px;
    margin: 0 auto;
    padding: 22px 18px max(24px, var(--way-room));
  }
  /* The count on the title's line, smaller and grey, as Atlas's (Norman, 2026-12-18); under it where the two don't fit (Chrome's zoom). */
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 12px;
    margin-bottom: 12px;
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
  /* Three equal buttons; where their words don't fit side by side (Chrome's zoom, et-17), the last goes to a second line. */
  .views {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-bottom: 12px;
    padding: 4px;
    border-radius: 16px;
    background: var(--tile);
  }
  .views button {
    flex: 1 1 0;
    min-width: max-content;
    min-height: 44px;
    padding: 0 10px;
    border: 0;
    border-radius: 12px;
    background: none;
    color: var(--soft);
    font-weight: 600;
  }
  .views [aria-pressed='true'] {
    background: var(--raised);
    color: var(--text);
  }
  /* The rows run off the screen edge, faded where they go on (edge-fade.ts), so it is clear that they scroll. On a computer they wrap.
     Their padding holds the chips' tap areas, which a scrolling row would cut; the margins take the extra back (with the margins round
     them, which collapse). */
  .chips {
    display: flex;
    gap: 6px;
    margin: -3px -18px;
    padding: 5px 18px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .chips + .chips {
    margin-top: 3px;
  }
  /* A row of chips that fits doesn't scroll, so a swipe there moves between the views. */
  .chips:not([data-fade]) {
    touch-action: pan-y;
  }
  .chips::-webkit-scrollbar {
    display: none;
  }
  @media (min-width: 900px) {
    .chips {
      flex-wrap: wrap;
      gap: 10px 6px;
      margin: -3px 0;
      padding: 5px 0;
      overflow: visible;
    }
  }
  .chip {
    flex: none;
    min-height: 38px;
    padding: 0 14px;
    border: 0;
    border-radius: 99px;
    background: var(--tile);
    color: var(--soft);
    font-size: 14px;
    font-weight: 600;
    white-space: nowrap;
  }
  .chip[aria-pressed='true'] {
    background: var(--strong);
    color: var(--on-strong);
  }
</style>
