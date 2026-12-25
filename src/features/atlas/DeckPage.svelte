<script lang="ts">
  import { ChevronRight, Pencil, Star } from '@lucide/svelte'
  import { commanderNamesOf, deckName } from '../../core/deck-names'
  import { percent } from '../../core/ranking'
  import { db, live } from '../../db/database'
  import { readDeckPage } from '../../db/deck-list'
  import CommanderArt from '../../ui/CommanderArt.svelte'
  import { deckArt } from '../../ui/deck-art.svelte'
  import OtherGames from '../../ui/OtherGames.svelte'
  import TopBar from '../../ui/TopBar.svelte'
  import DeckLastGames from './DeckLastGames.svelte'
  import DeletedDeckActions from './DeletedDeckActions.svelte'
  import DeckPageStyle from './DeckPageStyle.svelte'

  /**
   * A deck's page, over the list: style, bracket, the link, the description, record, its last games. See "Deck page" in
   * docs/atlas-design.md. The pen beside the name (`onChange(false)`) opens the form, `onChange(true)` with the style first. A deleted deck offers Restore, and to its owner "Delete for good", which both ask first.
   * The record and "All games" open Chronicle's Games with the deck chosen (`onChronicle(deck)`), a last game its page (`onChronicle(deck, game)`, fb-9).
   */
  const { id, favourite, onFavourite, onBack, onChange, onChronicle, onRestored, onGone }: {
    id: string
    /** Marked with the star, on this phone (Norman, 2026-12-24): then it is on top of Atlas's list. */
    favourite: boolean
    onFavourite: (on: boolean) => void
    onBack: () => void
    onChange: (style: boolean) => void
    onChronicle: (deck: string, game?: string) => void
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
    <!-- The pen at the end of Back's line, as the group's name in Settings (et-40, Norman 2026-12-18). -->
    <TopBar title={$page ? deckName($page.deck) : ''} {onBack}>
      {#snippet icons()}
        {#if $page && $page.deck.deletedAt === null}<button type="button" class="kit-icon star" aria-label="Favourite" aria-pressed={favourite} onclick={() => onFavourite(!favourite)}><Star aria-hidden="true" /></button>{/if}
        {#if $page?.mayChange}<button type="button" class="kit-icon" aria-label="Change the deck" onclick={() => onChange(false)}><Pencil aria-hidden="true" /></button>{/if}
      {/snippet}
    </TopBar>

    {#if $page === null}
      <p class="soft">This deck isn’t on this phone.</p>
    {:else if $page}
      {@const { deck, description, ownerName, record, others, lastGames, games, mayChange, mayRestore, mayDeleteForGood } = $page}
      {@const commanders = commanderNamesOf(deck).join(' + ')}
      {@const pictures = artOf(deck)}
      {@const artists = [...new Set(pictures.map(picture => picture.artist))].join(' and ')}
      <div class="art" class:gone={noArt} aria-hidden="true"><CommanderArt {pictures} bind:missing={noArt} /></div>
      <!-- Scryfall asks that the artist and the source of the picture can be found where it is shown. -->
      {#if artists && !noArt}<p class="artist">Art by {artists}, from Scryfall. ™ & © Wizards of the Coast</p>{/if}
      {#if commanders !== deckName(deck)}<p class="full">{commanders}</p>{/if}
      <!-- The link ends the line; the line breaks before it, never inside it. -->
      <p class="owner">
        <b>{ownerName}</b>’s deck{deck.bracket ? ` · Bracket ${deck.bracket}` : ''}{#if deck.deckUrl}{' · '}<a
            class="tap-area list"
            href={deck.deckUrl}
            target="_blank"
            rel="noreferrer">Deck list ↗</a
          >{/if}
      </p>
      {#if description}<p class="description">{description}</p>{/if}
      {#if deck.deletedAt !== null}<p class="soft deleted">Deleted. Its games still count.</p>{/if}
      {#if mayRestore}
        <DeletedDeckActions {deck} name={deckName(deck)} {ownerName} forGood={mayDeleteForGood} played={games > 0} {onRestored} {onGone} />
      {/if}

      <h3>Style</h3>
      <div class="card">
        <DeckPageStyle mix={deck.mix} {mayChange} onAdd={() => onChange(true)} />
      </div>

      <h3>Record</h3>
      {#if games}
        <!-- A card that opens Games with the deck chosen, the chevron at its end (fb-9). -->
        <button type="button" class="card record opens" onclick={() => onChronicle(deck.id)}>
          <span>{@render recordOf()}</span><ChevronRight aria-hidden="true" />
        </button>
      {:else}
        <div class="card record">{@render recordOf()}</div>
      {/if}
      {#snippet recordOf()}
        {#if !record}
          <p class="soft">{others.length ? 'No Free-for-all games yet.' : games ? `${ownerName} hasn’t played it yet.` : 'No games yet.'}</p>
        {:else if record.place !== null}
          <p class="big">{percent(record.rate)}%</p>
          <p class="soft small">{record.wins} of {record.games} games</p>
        {:else}
          <p class="big">{record.wins} of {record.games}</p>
          <p class="soft small">games</p>
        {/if}
      {/snippet}
      <OtherGames lines={others} />

      {#if games}
        <DeckLastGames {lastGames} {games} onGame={game => onChronicle(deck.id, game)} onAll={() => onChronicle(deck.id)} />
      {/if}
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
    padding: 0 18px max(24px, var(--way-room));
  }
  /* Tall enough that the art isn't a thin strip (Norman, fb-7): 16:9, about 210 px on a phone, at most 240 px on a wide screen. */
  .art {
    aspect-ratio: 16 / 9;
    max-height: 240px;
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
  .list {
    color: var(--strong);
    font-weight: 600;
    text-decoration: none;
    white-space: nowrap;
  }
  .star[aria-pressed='true'] {
    color: var(--strong);
  }
  .star[aria-pressed='true'] :global(svg) {
    fill: currentColor;
  }
  .description {
    margin: 8px 2px 0;
    overflow-wrap: anywhere;
    white-space: pre-line;
  }
  .deleted {
    margin: 6px 2px 0;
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
  .big {
    font-variant-numeric: tabular-nums;
    font-size: 38px;
    font-weight: 800;
  }
  /* The record as a button: the whole card, the chevron at its end. */
  .opens {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    width: 100%;
    border: 0;
    color: var(--text);
    text-align: left;
  }
  .opens:active {
    background: var(--raised);
  }
  .opens > :global(svg) {
    flex: none;
    color: var(--soft);
  }
</style>
