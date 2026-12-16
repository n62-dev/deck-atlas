<script lang="ts">
  import { deckName } from '../../core/deck-names'
  import type { ListedDeck } from '../../core/deck-list'
  import { ARCHETYPES, styleName } from '../../core/styles'

  /** One deck in the list: picture, short name, "Owner · main style · B4", the record, and the style as a thin bar. A tap opens its page. */
  const { listed, onOpen }: { listed: ListedDeck; onOpen: () => void } = $props()
  const { deck, ownerName, games, wins } = $derived(listed)
</script>

<li class="deck" data-deck={deck.id}>
  <button type="button" onclick={onOpen}>
    <!-- The commander's picture comes in step 6f. -->
    <span class="art" aria-hidden="true"></span>
    <span class="what">
      <b>{deckName(deck)}</b>
      <small>{ownerName} · {styleName(deck.mix)}{deck.bracket ? ` · B${deck.bracket}` : ''}</small>
    </span>
    <span class="record">{games ? `${wins} of ${games}` : 'No games'}</span>
    {#if deck.mix}
      {@const mix = deck.mix}
      <span class="bar" aria-hidden="true">
        {#each ARCHETYPES.filter(archetype => mix[archetype] > 0) as archetype (archetype)}
          <i style:flex={mix[archetype]} style:background="var(--{archetype})"></i>
        {/each}
      </span>
    {/if}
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
  button:active {
    background: var(--raised);
  }
  .art {
    width: 52px;
    height: 52px;
    border-radius: 12px;
    background: #4a4f57;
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
    display: flex;
    gap: 2px;
    height: 4px;
    border-radius: 2px;
    overflow: hidden;
  }
  .bar i {
    min-width: 0;
  }
</style>
