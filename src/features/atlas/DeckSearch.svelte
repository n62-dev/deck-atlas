<script lang="ts">
  import { X } from '@lucide/svelte'
  import { deckBrackets, deckOwners, type DeckFilter, type DeckSort, type ListedDeck } from '../../core/deck-list'
  import { ARCHETYPES, archetypeName, type Archetype } from '../../core/styles'
  import FilterButton from '../../ui/FilterButton.svelte'
  import FilterChips from '../../ui/FilterChips.svelte'
  import { keysOf, offered } from '../../ui/filters'

  /**
   * The search field, the filter button and, under them, the chosen filters with how many decks were found; list and map show the same.
   * See "Search and filters" in docs/atlas-design.md. On a phone `view` switches between List and Map beside the search; `showViews` is
   * false on a computer, which shows both.
   */
  let {
    filter = $bindable(),
    view = $bindable(),
    all,
    found,
    showViews,
  }: { filter: DeckFilter; view: 'list' | 'map'; all: ListedDeck[]; found: number; showViews: boolean } = $props()

  const kinds = $derived(offered([
    {
      label: 'Player',
      values: deckOwners(all).map(({ id, name }) => ({ key: id, name })),
      chosen: keysOf(filter.player),
      choose: ([key]) => (filter.player = key ?? null),
    },
    {
      label: 'Style',
      values: ARCHETYPES.map(archetype => ({ key: archetype, name: archetypeName(archetype) })),
      chosen: keysOf(filter.style),
      choose: ([key]) => (filter.style = (key ?? null) as Archetype | null),
    },
    {
      label: 'Bracket',
      circle: true,
      values: deckBrackets(all).map(n => ({ key: String(n), name: String(n), chip: `Bracket ${n}` })),
      chosen: keysOf(filter.bracket),
      choose: ([key]) => (filter.bracket = key === undefined ? null : Number(key)),
    },
    {
      label: 'Sort',
      sort: 'name',
      values: [{ key: 'name', name: 'Name' }, { key: 'newest', name: 'Newest', chip: 'Newest first' }, { key: 'played', name: 'Most played' }],
      chosen: keysOf(filter.sort === 'name' ? null : filter.sort),
      choose: ([key]) => (filter.sort = (key ?? 'name') as DeckSort),
    },
  ]))
</script>

<div class="controls">
  <div class="search-row">
    <!-- The app draws the field's × itself (C7), as the browsers' differ. It clears only the text. -->
    <span class="search">
      <input
        class="kit-field"
        type="search"
        enterkeyhint="search"
        autocomplete="off"
        placeholder="Search"
        aria-label="Search decks, players and styles"
        bind:value={filter.text}
      />
      {#if filter.text}
        <button type="button" class="kit-icon clear" aria-label="Clear the search" onclick={() => (filter.text = '')}><X aria-hidden="true" /></button>
      {/if}
    </span>
    <FilterButton {kinds} shown={found} unit={['deck', 'decks']} />
    {#if showViews}
      <div class="kit-switch views" role="group" aria-label="View">
        <button type="button" class="tap-area" aria-pressed={view === 'list'} onclick={() => (view = 'list')}>List</button>
        <button type="button" class="tap-area" aria-pressed={view === 'map'} onclick={() => (view = 'map')}>Map</button>
      </div>
    {/if}
  </div>
  <FilterChips {kinds} shown={found} total={all.length} />
</div>

<style>
  .controls {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
  }
  /* List | Map goes under the search where the search would be narrower than 8em beside it and the filter button (Chrome's zoom, et-17);
     side by side down to 360 px wide. */
  .search-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .search {
    position: relative;
    flex: 1 1 8em;
    min-width: 0;
  }
  .search input {
    padding-right: 48px;
  }
  .search input::-webkit-search-cancel-button {
    display: none;
  }
  .clear {
    position: absolute;
    top: 0;
    right: 0;
  }
  .views {
    flex: none;
    margin-left: auto;
  }
  .views button {
    width: 58px;
  }
</style>
