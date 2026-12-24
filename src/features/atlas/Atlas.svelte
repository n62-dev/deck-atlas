<script lang="ts">
  import { untrack } from 'svelte'
  import { MediaQuery } from 'svelte/reactivity'
  import { mapShares } from '../../core/style-map'
  import { activeFilter, findDecks, isFiltered, NO_FILTER, type DeckFilter, type ListedDeck } from '../../core/deck-list'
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
  import { swipe } from '../../ui/swipe'
  import AtlasHead from './AtlasHead.svelte'
  import DeckForm from './DeckForm.svelte'
  import DeckList from './DeckList.svelte'
  import DeckMap from './DeckMap.svelte'
  import DeckPage from './DeckPage.svelte'
  import DeckSearch from './DeckSearch.svelte'
  import DeletedDecks from './DeletedDecks.svelte'
  import MapCard from './MapCard.svelte'

  /**
   * Atlas's first screen: the group's decks as a list and as the triangle map, with search and filters. See "Search and filters" and
   * "Triangle map" in docs/atlas-design.md. On a phone List and Map are two views of the same search; on a computer both are side by side.
   * `openDeck` is the deck whose page is open over them, which keep their search, filters and scroll place underneath. `editing` opens the
   * form above them: for the open deck, or for a new one. `styling` opens the style above the form. `merging` the merge above the form,
   * and the notice about two decks that may be the same (et-30), which needs this phone's `prefs`. Without a group, the card that points to
   * Settings (`onOpenSettings`, et-34) instead of "No decks yet".
   */
  let { openDeck = $bindable(null), editing = $bindable(false), styling = $bindable(false), prefs, onPrefs, onOpenSettings, onChronicle }: {
    openDeck?: string | null; editing?: boolean; styling?: boolean; prefs: Preferences; onPrefs: (change: Partial<Preferences>) => void
    onOpenSettings: () => void; onChronicle: (deck: string, game?: string) => void
  } = $props()
  let merging = $state<string | null>(null)
  const star = (id: string, on: boolean) => onPrefs({ favourites: on ? [...prefs.favourites, id] : prefs.favourites.filter(other => other !== id) })

  // undefined until it has been read; the group null without one.
  const decks = live(() => readDeckList(db))
  const group = live(() => readGroup(db))
  let filter = $state<DeckFilter>({ ...NO_FILTER })
  let view = $state<'list' | 'map'>('list')
  const wide = new MediaQuery('(min-width: 900px)')

  const all = $derived($decks?.listed ?? [])
  /** Whether the list is shown, with its search: a group with decks. */
  const listing = $derived($group !== null && $decks !== undefined && all.length > 0)
  const deleted = $derived($decks?.deleted ?? [])
  const active = $derived(activeFilter(all, filter))
  const found = $derived(findDecks(all, active))
  const foundIds = $derived(isFiltered(active) ? new Set(found.map(({ deck }) => deck.id)) : null)
  const artOf = deckArt(() => [...all, ...deleted].map(({ deck }) => deck))

  /** The deck of the card under the map; the decks of "Select"; the deck a mouse points at, in the list or on the map. */
  let chosen = $state<string | null>(null)
  let which = $state<string[] | null>(null)
  let pointed = $state<string | null>(null)
  const chosenDeck = $derived(all.find(({ deck }) => deck.id === chosen) ?? null)
  /** The card under the map shows a deck that is on it; on a computer also one clicked in the list beside it. A deck just added without a
      style is chosen too, but on a phone's map it has no dot, so the card says "Tap a dot" (Norman, 2026-12-21). */
  const cardDeck = $derived(chosenDeck && (wide.current || (chosenDeck.deck.mix && mapShares(chosenDeck.deck.mix))) ? chosenDeck : null)
  const whichDecks = $derived(which && all.filter(({ deck }) => which!.includes(deck.id)))

  const choose = (id: string | null) => ((chosen = id), (which = null))
  /** A tap beside the dots does nothing (Norman, 2026-12-18): the card's × lets go, and so does leaving the map. */
  const tap = (near: ListedDeck[]) => (near.length > 1 ? (which = near.map(({ deck }) => deck.id)) : near.length && choose(near[0].deck.id))
  $effect(() => {
    if (view === 'list') untrack(() => choose(null))
  })

  // On a phone a sideways swipe moves between List and Map, as in Chronicle (et-48); the map takes only taps, so it may start on it.
  let views = $state<HTMLElement>()
  const swiping = {
    moved: () => views,
    can: (step: -1 | 1) => listing && !wide.current && (step === 1 ? view === 'list' : view === 'map'),
    go: (step: -1 | 1) => (view = step === 1 ? 'map' : 'list'),
  }

  /** After saving: a message low on the screen for a moment. A deck just added is the chosen one. */
  let message: Message
  function done(text: string, id: string | null = null) {
    editing = false
    if (id) choose(id)
    message.show(text)
  }
</script>

<div class="atlas">
  <div class="list" inert={openDeck !== null || editing} use:swipe={swiping}>
    <div class="page" class:map-view={view === 'map' && !wide.current}>
      <!-- On a phone the title, the search and the chosen filters stay at the top while a long list scrolls (et-45, S1). -->
      <div class="top">
        <!-- The count is the total, also while a filter is on. -->
        <AtlasHead count={$group === null || $group?.removed ? 0 : all.length} onAdd={() => (editing = true)} />
        {#if listing && !wide.current}
          <div class="search-place"><DeckSearch bind:filter bind:view {all} found={found.length} showViews /></div>
        {/if}
      </div>

      {#if $group === null || $group?.removed}
        <NoGroup {onOpenSettings} removed={$group?.removed} />
      {:else if $decks && !all.length}
        <EmptyCard title="No decks yet" action="Add the first deck" onAction={() => (editing = true)} />
        <DeletedDecks decks={deleted} {artOf} onRow={id => (openDeck = id)} />
      {:else if $decks}
        <div class="views" bind:this={views}>
          {#if wide.current}
            <div class="search-place"><DeckSearch bind:filter bind:view {all} found={found.length} showViews={false} /></div>
          {/if}
          {#if wide.current || view === 'map'}
            <div class="side">
              <div class="map">
                <DeckMap
                  decks={all}
                  found={foundIds}
                  {chosen}
                  {pointed}
                  every={wide.current}
                  onTap={tap}
                  onPoint={id => (pointed = id)}
                />
              </div>
              <div class="card-place" class:stick={cardDeck !== null || whichDecks !== null}>
                <MapCard chosen={cardDeck} which={whichDecks} {artOf} onOpen={id => (openDeck = id)} onPick={choose} onClose={() => choose(null)} />
              </div>
            </div>
          {/if}
          {#if wide.current || view === 'list'}
            <div class="found-decks">
              <DeckList
                {found}
                favourites={prefs.favourites}
                filtered={foundIds !== null}
                {artOf}
                {chosen}
                {pointed}
                onRow={id => (wide.current ? choose(id) : (openDeck = id))}
                onPoint={wide.current ? id => (pointed = id) : undefined}
              />
              <!-- Not on the map, so a tap opens the page also on a computer. -->
              <DeletedDecks decks={findDecks(deleted, active)} {artOf} onRow={id => (openDeck = id)} />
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
          id={openDeck} {onChronicle}
          favourite={prefs.favourites.includes(openDeck)}
          onFavourite={on => star(openDeck!, on)}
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
  /* Up and down scroll; sideways is the swipe's (swipe.ts), and a view sliding out is cut at the edge. */
  .list {
    isolation: isolate; /* so that its sticky head stays under a deck's page (it covered Back and the picture, Norman) */
    height: 100%;
    overflow: hidden auto;
    touch-action: pan-y;
    scroll-padding-bottom: var(--way-room);
  }
  .page {
    max-width: 620px;
    margin: 0 auto;
    padding: 22px 18px max(24px, var(--way-room));
  }
  /* Over the page's padding, so that what scrolls under it is hidden; as Chronicle's head, not on a window lower than 440 px. */
  .top {
    position: relative;
    z-index: 2;
    margin: -22px -18px 0;
    padding: 22px 18px 0;
    background: var(--color-bg);
  }
  .top .search-place {
    padding-bottom: 12px;
  }
  @media (min-height: 440px) and (max-width: 899px) {
    .top {
      position: sticky;
      top: -10px;
    }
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
    flex: 1 0 auto;
    grid-template-rows: 1fr;
  }
  .map-view .side {
    display: flex;
    flex-direction: column;
  }
  /* At least 250 px, less on a short screen, so that the map and its card fit at 360 x 640 (et-44, S2). */
  .map {
    flex: 1 1 0;
    min-height: clamp(160px, 100dvh - 460px, 250px);
    margin-bottom: 10px;
  }
  /* The card stays just above the bottom edge when the map pushes it off the screen, so a tap never scrolls the page. The example card stays
     in its place, so that on a short screen it doesn't lie over the triangle (et-17). */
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
