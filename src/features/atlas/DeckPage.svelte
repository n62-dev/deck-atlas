<script lang="ts">
  import { ChevronLeft, Pencil } from '@lucide/svelte'
  import { commanderNamesOf, deckName } from '../../core/deck-names'
  import { percent } from '../../core/ranking'
  import { db, live } from '../../db/database'
  import { readDeckPage } from '../../db/deck-list'
  import CommanderArt from '../../ui/CommanderArt.svelte'
  import { deckArt } from '../../ui/deck-art.svelte'
  import DeletedDeckActions from './DeletedDeckActions.svelte'
  import DeckPageStyle from './DeckPageStyle.svelte'

  /**
   * A deck's page, over the list: style, bracket, the link, the description, record, who else played it. See "Deck page" in
   * docs/atlas-design.md. The pen beside the name (`onChange(false)`) opens the form, `onChange(true)` with the style first. A deleted deck offers Restore and "Delete for good", which asks first.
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
      {#if $page}
        <!-- The pen right after the name's last word, as the group's name in Settings (et-40). -->
        <div class="title">
          <h2>{deckName($page.deck)}</h2>{#if $page.mayChange}<button type="button" class="tap-area pen" aria-label="Change the deck" onclick={() => onChange(false)}
              ><Pencil size={18} aria-hidden="true" /></button
            >{/if}
        </div>
      {/if}
    </div>

    {#if $page === null}
      <p class="soft">This deck isn’t on this phone.</p>
    {:else if $page}
      {@const { deck, description, ownerName, record, others, mayChange, mayRestore } = $page}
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
        <DeletedDeckActions {deck} played={!!record || others.length > 0} {onRestored} {onGone} />
      {/if}

      <h3>Style</h3>
      <div class="card">
        <DeckPageStyle mix={deck.mix} {mayChange} onAdd={() => onChange(true)} />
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
    padding: 0 18px max(24px, var(--way-room));
  }
  /* The title goes under Back where its longest word doesn't fit beside it (Chrome's zoom, et-17). Back and the title stay at the top
     while the page scrolls (et-40), on a window of at least 440 px as the deck's form. */
  .top {
    z-index: 2;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 8px;
    margin: 0 -18px 8px;
    padding: 12px 18px 4px;
    background: var(--color-bg);
  }
  @media (min-height: 440px) {
    .top {
      position: sticky;
      top: 0;
    }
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
  .title {
    flex: 1 1 0;
    max-width: 100%;
    overflow-wrap: break-word;
  }
  h2 {
    display: inline;
    margin: 0;
    font-size: 20px;
    font-weight: 700;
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
  .list {
    color: var(--portal);
    font-weight: 600;
    text-decoration: none;
    white-space: nowrap;
  }
  .description {
    margin: 8px 2px 0;
    overflow-wrap: anywhere;
    white-space: pre-line;
  }
  .deleted {
    margin: 6px 2px 0;
  }
  /* As the group's Rename in Settings, after the name's last word: drawn no higher than the name's line, so that a name on two lines
     keeps clear of it (Chrome's zoom); its tap area is 48 px all the same. */
  .pen {
    display: inline-grid;
    place-items: center;
    width: 32px;
    height: 24px;
    margin-left: 4px;
    padding: 0;
    border: 0;
    border-radius: 8px;
    background: none;
    color: var(--soft);
    vertical-align: -3px;
  }
  .pen:active {
    background: var(--raised);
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
