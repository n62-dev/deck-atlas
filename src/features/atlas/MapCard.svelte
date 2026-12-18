<script lang="ts">
  import { commanderNamesOf, deckName } from '../../core/deck-names'
  import type { ListedDeck } from '../../core/deck-list'
  import { styleName } from '../../core/styles'
  import ArtCredit from '../../ui/ArtCredit.svelte'
  import type { CardArt } from '../../ui/card-art'
  import CommanderArt from '../../ui/CommanderArt.svelte'
  import { X } from '@lucide/svelte'
  import StyleBar from './StyleBar.svelte'

  /**
   * Under the map: the card of the chosen deck in one row (a tap opens its page), "Select" when a tap was close to several, or a greyed
   * example card that shows what a tap brings (et-40). Its place keeps its height whatever it shows, and "Select" grows upwards over the
   * map, so that a tap never moves the page. Its × lets go of the chosen deck or of "Select" (`onClose`; a tap beside the dots doesn't,
   * Norman 2026-12-18). `artOf` gives a deck's commander art. The line about the art stands under it.
   */
  const {
    chosen,
    which,
    artOf,
    onOpen,
    onPick,
    onClose,
  }: {
    chosen: ListedDeck | null
    which: ListedDeck[] | null
    artOf: (deck: ListedDeck['deck']) => CardArt[]
    onOpen: (id: string) => void
    onPick: (id: string) => void
    onClose: () => void
  } = $props()
</script>

<div class="place">
  {#if which}
    <div class="card which" role="group" aria-label="Select">
      <div class="head"><p>Select</p>{@render close()}</div>
      {#each which as { deck, ownerName, mine } (deck.id)}
        <button type="button" class="row" onclick={() => onPick(deck.id)}>
          <span class="art" class:mine aria-hidden="true"><CommanderArt pictures={artOf(deck)} {deck} /></span>
          <span class="what"><b>{deckName(deck)}</b><small>{ownerName} · {styleName(deck.mix)}</small></span>
        </button>
      {/each}
    </div>
  {:else if chosen}
    {@const { deck, ownerName, mine } = chosen}
    {@const commanders = commanderNamesOf(deck).join(' + ')}
    <div class="card chosen" role="group" aria-label="Chosen deck">
      <button type="button" class="open" onclick={() => onOpen(deck.id)}>
        <span class="art" class:mine aria-hidden="true"><CommanderArt pictures={artOf(deck)} {deck} /></span>
        <span class="what">
          <b>{deckName(deck)}</b>
          <!-- The name once, when the deck is called by its commander (as on the deck's page). -->
          {#if commanders !== deckName(deck)}<small>{commanders}</small>{/if}
          <small>{ownerName} · {styleName(deck.mix)}{deck.bracket ? ` · B${deck.bracket}` : ''}</small>
        </span>
      </button>
      {#if deck.deckUrl}<a class="tap-area list-link" href={deck.deckUrl} target="_blank" rel="noreferrer" aria-label="Deck list">List ↗</a>{/if}
      {@render close()}
      {#if deck.mix}<span class="bar"><StyleBar mix={deck.mix} /></span>{/if}
    </div>
  {:else}
    <div class="card example" role="note" aria-label="Tap a dot to see its deck here">
      <span class="art" aria-hidden="true"></span>
      <span class="what"><b>Commander name</b><small>Owner · Style</small></span>
    </div>
  {/if}
</div>
<ArtCredit />

{#snippet close()}
  <button type="button" class="kit-icon close" aria-label="Close" onclick={onClose}><X aria-hidden="true" /></button>
{/snippet}

<style>
  .place {
    position: relative;
    height: 84px;
  }
  .card {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    min-height: 100%;
    margin: 0;
    border-radius: 16px;
    background: var(--tile);
    box-shadow: 0 -6px 18px #0009;
  }
  /* The chosen deck's card greyed out, with words in place of a deck: an empty square and two grey lines. */
  .example {
    display: grid;
    grid-template-columns: 52px minmax(0, 1fr);
    align-items: center;
    gap: 12px;
    padding: 10px 12px 14px 10px;
    box-shadow: none;
    opacity: 0.55;
  }
  /* Its words are no names: they break where they don't fit (Chrome's zoom) rather than being cut. */
  .example b,
  .example small {
    white-space: normal;
  }
  .example b {
    color: var(--soft);
    font-size: 17px;
  }
  .chosen {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    gap: 10px;
    padding: 10px 4px 14px 10px;
  }
  /* The × keeps its 48 px to tap but sits close to the card's corner. */
  .close {
    margin: -4px 0;
  }
  .open {
    display: grid;
    grid-template-columns: 52px minmax(0, 1fr);
    align-items: center;
    gap: 12px;
    min-height: 56px;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    text-align: left;
  }
  .art {
    width: 52px;
    height: 52px;
    border-radius: 12px;
    background: #4a4f57;
  }
  /* Your own deck: a thin blue ring round its picture, as in the list. */
  .art.mine {
    box-shadow: 0 0 0 2px var(--strong);
  }
  .what {
    display: grid;
    gap: 1px;
    min-width: 0;
  }
  b,
  small {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  b {
    color: var(--text);
    font-weight: 600;
  }
  .open b {
    font-size: 17px;
  }
  small {
    color: var(--soft);
    font-size: 13px;
  }
  .list-link {
    display: flex;
    align-items: center;
    min-height: 44px;
    padding: 0 12px;
    border-radius: 12px;
    background: var(--raised);
    color: var(--text);
    font-size: 14px;
    font-weight: 600;
    text-decoration: none;
  }
  .bar {
    position: absolute;
    right: 12px;
    bottom: 7px;
    left: 72px;
  }
  /* A long list scrolls in itself, never the page. */
  .which {
    max-height: min(60dvh, 420px);
    padding: 8px;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .which .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .which p {
    margin: 2px 4px;
    font-weight: 700;
  }
  .row {
    display: grid;
    grid-template-columns: 36px minmax(0, 1fr);
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 52px;
    margin-top: 6px;
    padding: 6px 10px;
    border: 0;
    border-radius: 12px;
    background: var(--raised);
    color: inherit;
    text-align: left;
  }
  .row .art {
    width: 36px;
    height: 36px;
    border-radius: 9px;
    background: #5a5f67;
  }
</style>
