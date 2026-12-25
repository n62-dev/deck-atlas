<script lang="ts">
  import { deckName } from '../../core/deck-names'
  import type { ListedDeck } from '../../core/deck-list'
  import { styleName } from '../../core/styles'
  import type { CardArt } from '../../ui/card-art'
  import CommanderArt from '../../ui/CommanderArt.svelte'
  import StyleBar from './StyleBar.svelte'

  /**
   * One deck in the list: picture (ringed in blue if it is yours), short name, "Owner · main style · B4", the record, and the style as a thin bar. A tap opens its
   * page, or on a computer shows its card under the map. `chosen` is the deck of that card; `pointed` is lit because the mouse points
   * at it here or at its dot, and `onPoint` tells when the mouse comes or goes.
   */
  const {
    listed,
    pictures,
    chosen = false,
    pointed = false,
    onOpen,
    onPoint,
  }: { listed: ListedDeck; pictures: CardArt[]; chosen?: boolean; pointed?: boolean; onOpen: () => void; onPoint?: (on: boolean) => void } = $props()
  const { deck, ownerName, mine, games, wins, other } = $derived(listed)
</script>

<li class="deck" data-deck={deck.id}>
  <button
    type="button"
    class:chosen
    class:pointed
    onclick={onOpen}
    onpointerenter={event => event.pointerType === 'mouse' && onPoint?.(true)}
    onpointerleave={event => event.pointerType === 'mouse' && onPoint?.(false)}
  >
    <span class="art" class:mine aria-hidden="true"><CommanderArt {pictures} {deck} /></span>
    <span class="what">
      <b>{deckName(deck)}</b>
      <small>{ownerName} · {styleName(deck.mix)}{deck.bracket ? ` · B${deck.bracket}` : ''}</small>
    </span>
    <span class="record">{games ? `${wins} of ${games}` : other ? '–' : 'No games'}</span>
    {#if deck.mix}<span class="bar"><StyleBar mix={deck.mix} /></span>{/if}
  </button>
</li>

<style>
  button {
    position: relative;
    display: grid;
    width: 100%;
    grid-template-columns: 52px minmax(0, 1fr) auto;
    align-items: center;
    gap: 2px 12px;
    min-height: 68px;
    padding: 8px 14px 12px 8px;
    border: 0;
    border-radius: 16px;
    background: var(--tile);
    color: inherit;
    text-align: left;
  }
  button:active,
  button.pointed {
    background: var(--raised);
  }
  button.chosen {
    outline: 2px solid var(--strong);
    outline-offset: -2px;
  }
  .art {
    width: 52px;
    height: 52px;
    border-radius: 12px;
    background: #4a4f57;
  }
  /* Your own deck (Norman, 2026-12-18): a thin ring in the one blue round its picture. */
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
  small {
    color: var(--soft);
    font-size: 13px;
  }
  .record {
    color: var(--text);
    font-size: 15px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .bar {
    position: absolute;
    left: 72px;
    right: 14px;
    bottom: 6px;
  }
  /* Narrower than 300 px (Chrome's zoom, et-17) the record goes under the name, and name and line wrap instead of being cut. */
  @media (max-width: 300px) {
    button {
      grid-template-columns: 52px minmax(0, 1fr);
    }
    .art {
      grid-row: 1 / 3;
    }
    .record {
      grid-column: 2;
    }
    b,
    small {
      overflow-wrap: break-word;
      white-space: normal;
    }
  }
</style>
