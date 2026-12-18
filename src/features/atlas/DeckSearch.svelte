<script lang="ts">
  import { X } from '@lucide/svelte'
  import { deckOwners, isFiltered, NO_FILTER, type DeckFilter, type ListedDeck } from '../../core/deck-list'
  import { ARCHETYPES, archetypeName } from '../../core/styles'
  import { edgeFade } from '../../ui/edge-fade'

  /**
   * The search field, the player chips and the style chips, and how many decks were found; list and map show the same. See "Search and
   * filters" in docs/atlas-design.md. On a phone `view` switches between List and Map beside the search; `showViews` is false on a computer,
   * which shows both.
   */
  let {
    filter = $bindable(),
    view = $bindable(),
    all,
    found,
    showViews,
  }: { filter: DeckFilter; view: 'list' | 'map'; all: ListedDeck[]; found: number; showViews: boolean } = $props()
</script>

<div class="controls">
  <div class="search-row">
    <!-- The app draws the field's × itself (C7), as the browsers' differ. -->
    <span class="search">
      <input
        class="kit-field"
        type="search"
        enterkeyhint="search"
        autocomplete="off"
        placeholder="Deck, player or style"
        aria-label="Search decks, players and styles"
        bind:value={filter.text}
      />
      {#if filter.text}
        <button type="button" class="kit-icon clear" aria-label="Clear the search" onclick={() => (filter.text = '')}><X aria-hidden="true" /></button>
      {/if}
    </span>
    {#if showViews}
      <div class="kit-switch views" role="group" aria-label="View">
        <button type="button" class="tap-area" aria-pressed={view === 'list'} onclick={() => (view = 'list')}>List</button>
        <button type="button" class="tap-area" aria-pressed={view === 'map'} onclick={() => (view = 'map')}>Map</button>
      </div>
    {/if}
  </div>
  <div class="chips" role="group" aria-label="Player" use:edgeFade>
    {#each deckOwners(all) as { id, name } (id)}
      <button type="button" class="kit-chip" aria-pressed={filter.player === id} onclick={() => (filter.player = filter.player === id ? null : id)}
        >{name}</button
      >
    {/each}
  </div>
  <div class="chips" role="group" aria-label="Style" use:edgeFade>
    {#each ARCHETYPES as archetype (archetype)}
      <button
        type="button"
        class="kit-chip"
        aria-pressed={filter.style === archetype}
        onclick={() => (filter.style = filter.style === archetype ? null : archetype)}>{archetypeName(archetype)}</button
      >
    {/each}
  </div>
  <p class="found" aria-live="polite">
    {#if isFiltered(filter)}{found} of {all.length} decks <button type="button" class="tap-area kit-link" onclick={() => (filter = { ...NO_FILTER })}>Clear</button>{/if}
  </p>
</div>

<style>
  .controls {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
  }
  /* List | Map goes under the search where the search would be narrower than 10em beside it (Chrome's zoom, et-17). */
  .search-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .search {
    position: relative;
    flex: 1 1 10em;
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
    width: 64px;
  }
  /* The rows run off the screen edge, faded where they go on (edge-fade.ts), so it is clear that they scroll. On a computer they wrap.
     Their padding holds the chips' tap areas, which a scrolling row would cut; the margin takes the extra back. */
  .chips {
    display: flex;
    gap: 6px;
    margin: -4px -18px;
    padding: 4px 18px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .chips::-webkit-scrollbar {
    display: none;
  }
  @media (min-width: 900px) {
    .chips {
      flex-wrap: wrap;
      gap: 8px 6px;
      margin: -4px 0;
      padding: 4px 0;
      overflow: visible;
    }
  }
  .chips .kit-chip {
    max-width: 70vw;
  }
  .found:empty {
    display: none;
  }
  .found {
    margin: 0;
    color: var(--soft);
    font-size: 14px;
  }
  .found .kit-link {
    min-height: 36px;
  }
</style>
