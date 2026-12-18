<script lang="ts">
  import { ChevronLeft } from '@lucide/svelte'
  import { commanderNamesOf, deckName } from '../../core/deck-names'
  import { percent } from '../../core/ranking'
  import { ARCHETYPES, archetypeName } from '../../core/styles'
  import { db, live } from '../../db/database'
  import { readDeckPage } from '../../db/deck-list'
  import CommanderArt from '../../ui/CommanderArt.svelte'
  import { deckArt } from '../../ui/deck-art.svelte'
  import DeletedDeckActions from './DeletedDeckActions.svelte'
  import StyleMap from './StyleMap.svelte'

  /**
   * A deck's page, over the list: style, bracket, record, who else played it, the link. See "Deck page" in docs/atlas-design.md.
   * `onChange(true)` opens the form with the style first. A deleted deck offers Restore and "Delete for good", which asks first.
   */
  const { id, onBack, onChange, onRestored, onGone }: {
    id: string
    onBack: () => void
    onChange: (style: boolean) => void
    onRestored: () => void
    onGone: () => void
  } = $props()

  // undefined until it has been read, null if this phone doesn't have the deck.
  const page = live(() => readDeckPage(db, id))
  // Its own lookup, since a deleted deck isn't in the list; what the list found is kept on the phone and isn't asked for again.
  const artOf = deckArt(() => ($page ? [$page.deck] : []))
  // Without a picture the banner is left out, not a grey block (et-34); it comes back when one loads.
  let noArt = $state(false)
</script>

<section class="deck-page" aria-label="Deck">
  <div class="inner">
    <div class="top">
      <button type="button" class="back" onclick={onBack}><ChevronLeft size={22} aria-hidden="true" />Back</button>
      {#if $page}<h2>{deckName($page.deck)}</h2>{/if}
    </div>

    {#if $page === null}
      <p class="soft">This deck isn’t on this phone.</p>
    {:else if $page}
      {@const { deck, ownerName, record, others, mayChange, mayRestore } = $page}
      {@const commanders = commanderNamesOf(deck).join(' + ')}
      {@const pictures = artOf(deck)}
      {@const artists = [...new Set(pictures.map(picture => picture.artist))].join(' and ')}
      <div class="art" class:gone={noArt} aria-hidden="true"><CommanderArt {pictures} bind:missing={noArt} /></div>
      <!-- Scryfall asks that the artist and the source of the picture can be found where it is shown. -->
      {#if artists && !noArt}<p class="artist">Art by {artists}, from Scryfall. ™ & © Wizards of the Coast</p>{/if}
      {#if commanders !== deckName(deck)}<p class="full">{commanders}</p>{/if}
      <p class="owner"><b>{ownerName}</b>’s deck{deck.bracket ? ` · Bracket ${deck.bracket}` : ''}</p>
      {#if deck.deletedAt !== null}<p class="soft">Deleted. Its games still count.</p>{/if}
      {#if mayRestore}
        <DeletedDeckActions {deck} played={!!record || others.length > 0} {onRestored} {onGone} />
      {:else if mayChange || deck.deckUrl}
        <div class="actions">
          {#if mayChange}<button type="button" class="btn" onclick={() => onChange(false)}>Change the deck</button>{/if}
          {#if deck.deckUrl}<a class="btn" href={deck.deckUrl} target="_blank" rel="noreferrer">Deck list ↗</a>{/if}
        </div>
      {/if}

      <h3>Style</h3>
      <div class="card">
        {#if deck.mix}
          {@const mix = deck.mix}
          <span class="bar" aria-hidden="true">
            {#each ARCHETYPES.filter(archetype => mix[archetype] > 0) as archetype (archetype)}
              <i style:flex={mix[archetype]} style:background="var(--{archetype})"></i>
            {/each}
          </span>
          <ul class="legend">
            {#each ARCHETYPES as archetype (archetype)}
              <li><i style:background="var(--{archetype})"></i>{archetypeName(archetype)} <b>{mix[archetype]}</b></li>
            {/each}
          </ul>
          <div class="map"><StyleMap {mix} /></div>
        {:else}
          <p class="soft">No style yet.</p>
          {#if mayChange}
            <button type="button" class="btn add-style" onclick={() => onChange(true)}>Add the style</button>
          {/if}
        {/if}
      </div>

      <h3>Record</h3>
      <div class="card record">
        {#if !record}
          <p class="soft">{others.length ? `${ownerName} hasn’t played it yet.` : 'No games yet.'}</p>
        {:else if record.place !== null}
          <p class="big">{percent(record.rate)}%</p>
          <p class="soft small">{record.wins} of {record.games} games</p>
        {:else}
          <p class="big">{record.wins} of {record.games}</p>
          <p class="soft small">games</p>
        {/if}
      </div>

      <h3>Played by others</h3>
      <div class="card">
        {#each others as other (other.id)}
          <p class="other"><span>{other.name}</span><b>{other.wins} of {other.games}</b></p>
        {:else}
          <p class="soft">Nobody yet.</p>
        {/each}
      </div>
    {/if}
  </div>
</section>

<style>
  .deck-page {
    position: absolute;
    inset: 0;
    z-index: 1;
    overflow-y: auto;
    overscroll-behavior: contain;
    scroll-padding-bottom: var(--way-room);
    background: var(--color-bg);
    color: var(--text);
    animation: page-in 0.22s ease-out;
  }
  @keyframes page-in {
    from {
      opacity: 0;
      translate: 0 18px;
    }
  }
  .inner {
    max-width: 620px;
    margin: 0 auto;
    padding: 16px 18px max(24px, var(--way-room));
  }
  /* The title goes under Back where its longest word doesn't fit beside it (Chrome's zoom, et-17). */
  .top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 8px;
    margin: 0 0 14px;
  }
  .back {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 4px;
    min-height: 48px;
    margin-left: -10px;
    padding: 0 12px;
    border: 0;
    border-radius: 14px;
    background: none;
    color: var(--portal);
    font-weight: 600;
  }
  h2 {
    flex: 1 1 0;
    max-width: 100%;
    margin: 0;
    font-size: 20px;
    font-weight: 700;
    overflow-wrap: break-word;
  }
  .art {
    height: 128px;
    border-radius: 18px;
    background: #4a4f57;
  }
  .art.gone {
    display: none;
  }
  p {
    margin: 0;
  }
  .artist {
    margin: 6px 2px 0;
    color: var(--soft);
    font-size: 12px;
    overflow-wrap: anywhere;
  }
  .full {
    margin: 12px 2px 0;
    color: var(--soft);
    overflow-wrap: anywhere;
  }
  .owner {
    margin: 8px 2px 0;
    font-size: 17px;
    overflow-wrap: anywhere;
  }
  .owner b {
    font-weight: 700;
  }
  .owner + .soft {
    margin: 6px 2px 0;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
  }
  .btn {
    display: inline-flex;
    flex: 1 1 140px;
    align-items: center;
    justify-content: center;
    min-height: 48px;
    padding: 0 18px;
    border: 0;
    border-radius: 14px;
    background: var(--raised);
    color: var(--text);
    font-size: 15px;
    font-weight: 600;
    text-decoration: none;
  }
  .btn:disabled {
    opacity: 0.38;
  }
  h3 {
    margin: 22px 2px 8px;
    color: var(--soft);
    font-size: 14px;
    font-weight: 600;
  }
  .card {
    padding: 14px;
    border-radius: 18px;
    background: var(--tile);
  }
  .soft {
    color: var(--soft);
  }
  .small {
    margin-top: 2px;
    font-size: 13px;
  }
  .bar {
    display: flex;
    gap: 2px;
    height: 8px;
    border-radius: 4px;
    overflow: hidden;
  }
  .bar i {
    min-width: 0;
  }
  .map {
    margin-top: 10px;
  }
  .add-style {
    margin-top: 12px;
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 16px;
    margin: 12px 0 0;
    padding: 0;
    font-size: 14px;
    list-style: none;
  }
  .legend li {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .legend i {
    width: 10px;
    height: 10px;
    border-radius: 50%;
  }
  .legend b,
  .big,
  .other b {
    font-variant-numeric: tabular-nums;
  }
  .big {
    font-size: 38px;
    font-weight: 800;
  }
  .other {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 2px;
  }
  .other + .other {
    border-top: 1px solid var(--line);
  }
  .other span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .other b {
    white-space: nowrap;
  }
</style>
