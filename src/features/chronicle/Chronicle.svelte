<script module lang="ts">
  import type { Filter } from '../../core/ranking'
  import type { RankingView } from '../../core/standings'

  /**
   * Kept while the app runs, so that the view, the chips and the open night are as they were when back comes from a deck's page in Atlas.
   * `night` is the evening of the night whose games are open in Games.
   */
  const choice = $state<{ view: RankingView | 'games'; night: number | null } & Filter>({ view: 'players', night: null })

  /** One of Chronicle's pages above its first screen: a player's or a game's. */
  export type ChroniclePage = { player: string } | { game: string }
</script>

<script lang="ts">
  import type { Preferences } from '../../core/preferences'
  import { standings } from '../../core/standings'
  import { db, live } from '../../db/database'
  import { readGroup } from '../../db/group'
  import { mergeAccess } from '../../db/merging'
  import { readGames } from '../../db/standings'
  import ArtCredit from '../../ui/ArtCredit.svelte'
  import { deckArt } from '../../ui/deck-art.svelte'
  import { edgeFade } from '../../ui/edge-fade'
  import EmptyCard from '../../ui/EmptyCard.svelte'
  import Merging from '../../ui/Merging.svelte'
  import NoGroup from '../../ui/NoGroup.svelte'
  import GameList from './GameList.svelte'
  import GamePage from './GamePage.svelte'
  import PlayerPage from './PlayerPage.svelte'
  import RankRow from './RankRow.svelte'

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
</script>

{#snippet chip(label: string, pressed: boolean, onclick: () => void)}
  <button type="button" class="tap-area chip" aria-pressed={pressed} {onclick}>{label}</button>
{/snippet}

{#snippet rows(list: NonNullable<typeof shown>['ranked'])}
  <ul class="ranks">
    {#each list as row (row.id)}
      {#if row.deck}
        {@const deck = row.deck}
        <RankRow {row} pictures={artOf(deck)} onOpen={() => onDeck(deck.id)} />
      {:else}
        <!-- Not added to the pages: two fingers on two rows open one page. -->
        <RankRow {row} onOpen={() => (pages = [{ player: row.id }])} />
      {/if}
    {/each}
  </ul>
{/snippet}

<div class="chronicle">
  <div class="ranking" inert={top !== undefined}>
    <div class="page">
      <h1>Chronicle</h1>
      {#if $games?.count}
        <p class="count">{$games.count} {$games.count === 1 ? 'game' : 'games'} on {$games.nights} {$games.nights === 1 ? 'night' : 'nights'}</p>
      {/if}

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

          <h2 class="rank-head">{filter.sides ? `Win rate at tables of ${filter.sides}` : 'Win rate at a table of 4'}</h2>
          {#if shown.ranked.length}
            {@render rows(shown.ranked)}
          {:else}
            <p class="none">Nobody has 5 games {filter.sides || filter.year ? 'with this choice' : 'yet'}.</p>
          {/if}
          {#if shown.few.length}
            <h3>Fewer than 5 games</h3>
            {@render rows(shown.few)}
          {/if}
          <p class="luck">Few games: one evening can swap places.</p>
          {#if choice.view === 'decks'}<ArtCredit />{/if}
        {/if}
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
  .ranking {
    height: 100%;
    overflow-y: auto;
  }
  .page {
    max-width: 620px;
    margin: 0 auto;
    padding: 22px 18px max(24px, var(--way-room));
  }
  h1 {
    margin: 0;
    font-size: 1.875rem;
    font-weight: 700;
  }
  .count {
    margin: 2px 0 12px;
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
  .rank-head {
    display: flex;
    align-items: center;
    min-height: 36px;
    margin: 14px 2px 8px;
    color: var(--soft);
    font-size: 14px;
    font-weight: 600;
  }
  .ranks {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  h3 {
    margin: 22px 2px 8px;
    color: var(--soft);
    font-size: 14px;
    font-weight: 600;
  }
  .none {
    margin: 0;
    padding: 18px 8px;
    color: var(--soft);
  }
  .luck {
    margin: 14px 2px 0;
    color: var(--soft);
    font-size: 13px;
  }
</style>
