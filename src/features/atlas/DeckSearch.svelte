<script lang="ts">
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
    <input
      class="search"
      type="search"
      enterkeyhint="search"
      autocomplete="off"
      placeholder="Deck, player or style"
      aria-label="Search decks, players and styles"
      bind:value={filter.text}
    />
    {#if showViews}
      <div class="views" role="group" aria-label="View">
        <button type="button" class="tap-area" aria-pressed={view === 'list'} onclick={() => (view = 'list')}>List</button>
        <button type="button" class="tap-area" aria-pressed={view === 'map'} onclick={() => (view = 'map')}>Map</button>
      </div>
    {/if}
  </div>
  <div class="chips" role="group" aria-label="Player" use:edgeFade>
    {#each deckOwners(all) as { id, name } (id)}
      <button type="button" class="chip" aria-pressed={filter.player === id} onclick={() => (filter.player = filter.player === id ? null : id)}
        >{name}</button
      >
    {/each}
  </div>
  <div class="chips" role="group" aria-label="Style" use:edgeFade>
    {#each ARCHETYPES as archetype (archetype)}
      <button
        type="button"
        class="chip"
        aria-pressed={filter.style === archetype}
        onclick={() => (filter.style = filter.style === archetype ? null : archetype)}>{archetypeName(archetype)}</button
      >
    {/each}
  </div>
  <p class="found" aria-live="polite">
    {#if isFiltered(filter)}{found} of {all.length} decks <button type="button" class="tap-area link" onclick={() => (filter = { ...NO_FILTER })}>Clear</button>{/if}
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
    display: block;
    flex: 1 1 10em;
    min-width: 0;
    min-height: 48px;
    padding: 0 14px;
    border: 0;
    border-radius: 14px;
    background: var(--tile);
    color: var(--text);
    font-size: 16px;
  }
  .search::placeholder {
    color: var(--soft);
  }
  .search:focus-visible {
    outline: 2px solid var(--portal);
  }
  .views {
    display: flex;
    flex: none;
    margin-left: auto;
    gap: 3px;
    padding: 3px;
    border-radius: 14px;
    background: var(--tile);
  }
  .views button {
    width: 64px;
    min-height: 42px;
    border: 0;
    border-radius: 11px;
    background: none;
    color: var(--soft);
    font-size: 14px;
    font-weight: 600;
  }
  .views [aria-pressed='true'] {
    background: var(--raised);
    color: var(--text);
  }
  /* The rows run off the screen edge, faded where they go on (edge-fade.ts), so it is clear that they scroll. On a computer they wrap.
     Their padding holds the chips' tap areas, which a scrolling row would cut; the margin takes the extra back. */
  .chips {
    display: flex;
    gap: 6px;
    margin: -3px -18px;
    padding: 5px 18px;
    overflow-x: auto;
    scrollbar-width: none;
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
  /* Drawn 38 px high; a clear border of 5 px makes its tap area 48 (et-12), and the margin takes it back. Not with .tap-area, as the
     ellipsis needs overflow: hidden, which would cut that box. */
  .chip {
    flex: none;
    max-width: 70vw;
    min-height: 48px;
    margin: -5px 0;
    padding: 0 14px;
    overflow: hidden;
    border: solid transparent;
    border-width: 5px 0;
    border-radius: 99px;
    background: var(--tile) padding-box;
    color: var(--soft);
    font-size: 14px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chip[aria-pressed='true'] {
    background-color: var(--strong);
    color: var(--on-strong);
  }
  .found:empty {
    display: none;
  }
  .found {
    margin: 0;
    color: var(--soft);
    font-size: 14px;
  }
  .link {
    min-height: 36px;
    padding: 0 6px;
    border: 0;
    background: none;
    color: var(--portal);
    font-weight: 600;
  }
</style>
