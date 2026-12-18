<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity'
  import { findDecks, isFiltered, NO_FILTER, type DeckFilter } from '../../core/deck-list'
  import type { Preferences } from '../../core/preferences'
  import { db, live } from '../../db/database'
  import { readDeckForm } from '../../db/deck-form'
  import { readDeckList } from '../../db/deck-list'
  import { readGroup } from '../../db/group'
  import { mergeAccess } from '../../db/merging'
  import ArtCredit from '../../ui/ArtCredit.svelte'
  import { deckArt } from '../../ui/deck-art.svelte'
  import EmptyCard from '../../ui/EmptyCard.svelte'
  import Merging from '../../ui/Merging.svelte'
  import Message from '../../ui/Message.svelte'
  import NoGroup from '../../ui/NoGroup.svelte'
  import DeckForm from './DeckForm.svelte'
  import DeckList from './DeckList.svelte'
  import DeckMap from './DeckMap.svelte'
  import DeckPage from './DeckPage.svelte'
  import DeckSearch from './DeckSearch.svelte'
  import DeletedDecks from './DeletedDecks.svelte'
  import MapCard from './MapCard.svelte'

  /**
   * Atlas's first screen: the group's decks as a list and as the triangle map, with search and chips. See "Search and filters" and
   * "Triangle map" in docs/atlas-design.md. On a phone List and Map are two views of the same search; on a computer both are side by side.
   * `openDeck` is the deck whose page is open over them, which keep their search, chips and scroll place underneath. `editing` opens the
   * form above them: for the open deck, or for a new one. `styling` opens the style above the form. `merging` the merge above the form,
   * and the notice about two decks that may be the same (et-30), which needs this phone's `prefs`. Without a group, the card that points to
   * Settings (`onOpenSettings`, et-34) instead of "No decks yet".
   */
  let { openDeck = $bindable(null), editing = $bindable(false), styling = $bindable(false), prefs, onPrefs, onOpenSettings }: {
    openDeck?: string | null; editing?: boolean; styling?: boolean; prefs: Preferences; onPrefs: (change: Partial<Preferences>) => void
    onOpenSettings: () => void
  } = $props()
  let merging = $state<string | null>(null)

  // undefined until it has been read; the group null without one.
  const decks = live(() => readDeckList(db))
  const group = live(() => readGroup(db))
  let filter = $state<DeckFilter>({ ...NO_FILTER })
  let view = $state<'list' | 'map'>('list')
  const wide = new MediaQuery('(min-width: 900px)')

  const all = $derived($decks?.listed ?? [])
  const deleted = $derived($decks?.deleted ?? [])
  const found = $derived(findDecks(all, filter))
  const foundIds = $derived(isFiltered(filter) ? new Set(found.map(({ deck }) => deck.id)) : null)
  const offMap = $derived(found.filter(({ deck }) => !deck.mix).length)
  const artOf = deckArt(() => [...all, ...deleted].map(({ deck }) => deck))

  /** The deck of the card under the map; the decks of "Which one?"; the deck a mouse points at, in the list or on the map. */
  let chosen = $state<string | null>(null)
  let which = $state<string[] | null>(null)
  let pointed = $state<string | null>(null)
  const chosenDeck = $derived(all.find(({ deck }) => deck.id === chosen) ?? null)
  const whichDecks = $derived(which && all.filter(({ deck }) => which!.includes(deck.id)))

  const choose = (id: string | null) => ((chosen = id), (which = null))

  /** After saving: a message low on the screen for a moment. A deck just added is the chosen one. */
  let message: Message
  function done(text: string, id: string | null = null) {
    editing = false
    if (id) choose(id)
    message.show(text)
  }
</script>

<div class="atlas">
  <div class="list" inert={openDeck !== null || editing}>
    <div class="page" class:map-view={view === 'map' && !wide.current}>
      <div class="head">
        <div>
          <h1>Atlas</h1>
          {#if all.length}<p class="count">{all.length} {all.length === 1 ? 'deck' : 'decks'}</p>{/if}
        </div>
        {#if all.length}<button type="button" class="add" onclick={() => (editing = true)}>+ Deck</button>{/if}
      </div>

      {#if $group === null}
        <NoGroup {onOpenSettings} />
      {:else if $decks && !all.length}
        <EmptyCard title="No decks yet" action="Add the first deck" onAction={() => (editing = true)} />
        <DeletedDecks decks={deleted} {artOf} onRow={id => (openDeck = id)} />
      {:else if $decks}
        <div class="views">
          <div class="search-place">
            <DeckSearch bind:filter bind:view {all} found={found.length} showViews={!wide.current} />
          </div>
          {#if wide.current || view === 'map'}
            <div class="side">
              <div class="map">
                <DeckMap
                  decks={all}
                  found={foundIds}
                  {chosen}
                  {pointed}
                  every={wide.current}
                  onTap={near => (near.length > 1 ? (which = near.map(({ deck }) => deck.id)) : choose(near[0]?.deck.id ?? null))}
                  onPoint={id => (pointed = id)}
                />
              </div>
              <p class="off-map">
                {#if offMap}{offMap} without style, not on the map{/if}
              </p>
              <div class="card-place" class:stick={chosenDeck !== null || whichDecks !== null}>
                <MapCard chosen={chosenDeck} which={whichDecks} {artOf} onOpen={id => (openDeck = id)} onPick={choose} />
              </div>
            </div>
          {/if}
          {#if wide.current || view === 'list'}
            <div class="found-decks">
              <DeckList
                {found}
                filtered={foundIds !== null}
                {artOf}
                {chosen}
                {pointed}
                onRow={id => (wide.current ? choose(id) : (openDeck = id))}
                onPoint={wide.current ? id => (pointed = id) : undefined}
                onClear={() => (filter = { ...NO_FILTER })}
              />
              <!-- Not on the map, so a tap opens the page also on a computer. -->
              <DeletedDecks decks={findDecks(deleted, filter)} {artOf} onRow={id => (openDeck = id)} />
              <ArtCredit />
            </div>
          {/if}
        </div>
      {/if}
    </div>
  </div>
  {#if openDeck !== null}
    <div inert={editing}>
      {#key openDeck}
        <DeckPage
          id={openDeck}
          onBack={() => (openDeck = null)}
          onChange={style => { editing = true; styling = style }}
          onRestored={() => done('Restored')}
          onGone={() => { openDeck = null; done('Deleted for good') }}
        />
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
        onMerge={() => (merging = data.deck?.id ?? null)}
      />
    {/await}
  {/if}
  <Merging kind="decks" access={mergeAccess(db)} {prefs} {onPrefs} quiet={openDeck === null && !editing} bind:open={merging}
    onMerged={stays => { if (openDeck !== null) openDeck = stays; done('Merged') }} />
  <Message bind:this={message} />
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
    scroll-padding-bottom: var(--way-room);
  }
  .page {
    max-width: 620px;
    margin: 0 auto;
    padding: 22px 18px max(24px, var(--way-room));
  }
  /* "+ Deck" goes under the title where both don't fit side by side (Chrome's zoom, et-17). */
  .head {
    display: flex;
    flex-wrap: wrap;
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

  /* A phone: the list, or the map, which takes the height that is left, with the card's place under it. */
  .views {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
  .map-view {
    display: flex;
    flex-direction: column;
    min-height: 100%;
    padding-bottom: max(12px, var(--way-room));
  }
  .map-view .views {
    flex: 1;
    grid-template-rows: auto 1fr;
  }
  .map-view .side {
    display: flex;
    flex-direction: column;
  }
  .map {
    flex: 1 1 0;
    min-height: 250px;
  }
  /* One line kept even when empty, so that a chip doesn't change the map's size. */
  .off-map {
    min-height: 1.4em;
    margin: 4px 0 6px;
    color: var(--soft);
    font-size: 14px;
    line-height: 1.4;
    text-align: center;
  }
  /* The card stays just above the bottom edge when the map pushes it off the screen, so a tap never scrolls the page. "Tap a dot" stays in its
     place, so that on a short screen it doesn't lie over the triangle (et-17). */
  .card-place {
    position: relative;
    z-index: 1;
  }
  .card-place.stick {
    position: sticky;
    bottom: 12px;
  }

  /* A computer: the map beside the list, staying in place while the list scrolls. */
  @media (min-width: 900px) {
    .page {
      max-width: 1120px;
    }
    .views {
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
      grid-template-rows: auto 1fr;
      grid-template-areas: 'side search' 'side list';
      align-items: start;
      column-gap: 28px;
    }
    .search-place {
      grid-area: search;
    }
    .found-decks {
      grid-area: list;
    }
    .side {
      position: sticky;
      top: 16px;
      grid-area: side;
    }
    .map {
      height: clamp(340px, calc(100dvh - 300px), 640px);
    }
    .card-place,
    .card-place.stick {
      position: static;
    }
  }
</style>
