<script lang="ts">
  import { deckOwners, findDecks, isFiltered, NO_FILTER, type DeckFilter } from '../../core/deck-list'
  import { ARCHETYPES, archetypeName } from '../../core/styles'
  import { db, live } from '../../db/database'
  import { readDeckForm } from '../../db/deck-form'
  import { readDeckList } from '../../db/deck-list'
  import DeckForm from './DeckForm.svelte'
  import DeckPage from './DeckPage.svelte'
  import DeckRow from './DeckRow.svelte'

  /**
   * Atlas's first screen: the group's decks, with search and chips. See "Search and filters" in docs/atlas-design.md. `openDeck` is the
   * deck whose page is open over the list, which keeps its search, chips and scroll place underneath. `editing` opens the form above
   * them: for the open deck, or for a new one. `styling` opens the style above the form.
   */
  let {
    openDeck = $bindable(null),
    editing = $bindable(false),
    styling = $bindable(false),
  }: { openDeck?: string | null; editing?: boolean; styling?: boolean } = $props()

  // undefined until it has been read.
  const decks = live(() => readDeckList(db))
  let filter = $state<DeckFilter>({ ...NO_FILTER })

  const all = $derived($decks ?? [])
  const found = $derived(findDecks(all, filter))
  const styled = $derived(found.filter(({ deck }) => deck.mix))
  const unstyled = $derived(found.filter(({ deck }) => !deck.mix))
  const clear = () => (filter = { ...NO_FILTER })

  /** A short message after saving, low on the screen. */
  let message = $state('')
  let hide: ReturnType<typeof setTimeout>
  function done(text: string) {
    editing = false
    message = text
    clearTimeout(hide)
    hide = setTimeout(() => (message = ''), 2600)
  }
</script>

<div class="atlas">
  <div class="list" inert={openDeck !== null || editing}>
    <div class="page">
      <div class="head">
        <div>
          <h1>Atlas</h1>
          <p class="count">{all.length ? `${all.length} ${all.length === 1 ? 'deck' : 'decks'}` : 'The decks of your group'}</p>
        </div>
        {#if all.length}<button type="button" class="add" onclick={() => (editing = true)}>+ Deck</button>{/if}
      </div>

      {#if $decks && !all.length}
        <div class="empty">
          <h2>No decks yet</h2>
          <p>A commander and an owner are enough to add one. Style, bracket and link can follow whenever you know them.</p>
          <button type="button" class="add" onclick={() => (editing = true)}>Add the first deck</button>
        </div>
      {:else if $decks}
        <div class="controls">
          <input
            class="search"
            type="search"
            enterkeyhint="search"
            autocomplete="off"
            placeholder="Deck, player or style"
            aria-label="Search decks, players and styles"
            bind:value={filter.text}
          />
          <div class="chips" role="group" aria-label="Player">
            {#each deckOwners(all) as { id, name } (id)}
              <button
                type="button"
                class="chip"
                aria-pressed={filter.player === id}
                onclick={() => (filter.player = filter.player === id ? null : id)}>{name}</button
              >
            {/each}
          </div>
          <div class="chips" role="group" aria-label="Style">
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
            {#if isFiltered(filter)}{found.length} of {all.length} decks <button type="button" class="link" onclick={clear}>Clear</button>{/if}
          </p>
        </div>

        {#if !found.length}
          <p class="none">No deck matches. <button type="button" class="link" onclick={clear}>Clear the search</button></p>
        {:else}
          <ul class="decks">
            {#each styled as listed (listed.deck.id)}
              <DeckRow {listed} onOpen={() => (openDeck = listed.deck.id)} />
            {/each}
          </ul>
          {#if unstyled.length}
            <!-- Folded, unless these are all there is to show. -->
            <details class="unstyled" open={!styled.length}>
              <summary>No style yet <span>{unstyled.length}</span></summary>
              <ul class="decks">
                {#each unstyled as listed (listed.deck.id)}
                  <DeckRow {listed} onOpen={() => (openDeck = listed.deck.id)} />
                {/each}
              </ul>
            </details>
          {/if}
        {/if}
      {/if}
    </div>
  </div>
  {#if openDeck !== null}
    <div inert={editing}>
      {#key openDeck}
        <DeckPage id={openDeck} onBack={() => (openDeck = null)} onChange={style => { editing = true; styling = style }} />
      {/key}
    </div>
  {/if}
  {#if editing}
    {#await readDeckForm(db, openDeck) then data}
      <DeckForm
        {data}
        bind:styling
        onClose={() => (editing = false)}
        onOpen={id => { editing = false; openDeck = id }}
        onSaved={done}
        onDeleted={() => { openDeck = null; done('Deleted') }}
      />
    {/await}
  {/if}
  {#if message}<p class="message" role="status">{message}</p>{/if}
</div>

<style>
  .atlas {
    position: relative;
    height: 100%;
    color: var(--text);
  }
  .list {
    height: 100%;
    overflow-y: auto;
  }
  .page {
    max-width: 620px;
    margin: 0 auto;
    padding: 22px 18px 24px;
  }
  .head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }
  .add {
    flex: none;
    min-height: 48px;
    padding: 0 18px;
    border: 0;
    border-radius: 14px;
    background: var(--strong);
    color: var(--on-strong);
    font-size: 15px;
    font-weight: 700;
  }
  .empty .add {
    margin-top: 16px;
  }
  .message {
    position: absolute;
    z-index: 3;
    bottom: 24px;
    left: 50%;
    max-width: min(90%, 420px);
    margin: 0;
    padding: 12px 18px;
    border-radius: 14px;
    background: var(--raised);
    box-shadow: 0 4px 18px #0008;
    font-size: 15px;
    font-weight: 600;
    text-align: center;
    translate: -50% 0;
    overflow-wrap: anywhere;
    pointer-events: none;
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
  .controls {
    display: grid;
    gap: 8px;
    min-width: 0;
    margin-bottom: 12px;
  }
  .search {
    display: block;
    width: 100%;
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
  /* The rows run off the screen edge, so it is clear that they scroll. */
  .chips {
    display: flex;
    gap: 6px;
    margin: 0 -18px;
    padding: 2px 18px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .chips::-webkit-scrollbar {
    display: none;
  }
  .chip {
    flex: none;
    max-width: 70vw;
    min-height: 38px;
    padding: 0 14px;
    overflow: hidden;
    border: 0;
    border-radius: 99px;
    background: var(--tile);
    color: var(--soft);
    font-size: 14px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chip[aria-pressed='true'] {
    background: var(--strong);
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
  .decks {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .unstyled {
    margin-top: 6px;
  }
  summary {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 48px;
    padding: 0 8px;
    color: var(--soft);
    font-weight: 600;
    cursor: pointer;
  }
  summary span {
    padding: 1px 9px;
    border-radius: 99px;
    background: var(--tile);
    font-size: 13px;
  }
  .unstyled[open] summary {
    margin-bottom: 6px;
  }
  .none {
    padding: 18px 8px;
    color: var(--soft);
  }
  .empty {
    margin-top: 26px;
    padding: 28px 20px;
    border-radius: 20px;
    background: var(--tile);
    text-align: center;
  }
  .empty h2 {
    margin: 0 0 6px;
    font-size: 1.25rem;
    font-weight: 700;
  }
  .empty p {
    margin: 0;
    color: var(--soft);
  }
</style>
