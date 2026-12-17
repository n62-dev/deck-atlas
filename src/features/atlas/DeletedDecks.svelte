<script lang="ts">
  import type { ListedDeck } from '../../core/deck-list'
  import type { CardArt } from '../../ui/card-art'
  import DeckRow from './DeckRow.svelte'

  /**
   * "Deleted decks", folded at the end of the list, only when there is one. A tap on a deck opens its page, with Restore and "Delete for
   * good" for whoever may. See "Restoring a deleted deck" in docs/atlas-design.md.
   */
  const { decks, artOf, onRow }: { decks: ListedDeck[]; artOf: (deck: ListedDeck['deck']) => CardArt[]; onRow: (id: string) => void } = $props()
</script>

{#if decks.length}
  <details class="deleted">
    <summary>Deleted decks <span>{decks.length}</span></summary>
    <ul>
      {#each decks as listed (listed.deck.id)}
        <DeckRow {listed} pictures={artOf(listed.deck)} onOpen={() => onRow(listed.deck.id)} />
      {/each}
    </ul>
  </details>
{/if}

<style>
  /* As "No style yet" in DeckList.svelte. */
  .deleted {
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
  .deleted[open] summary {
    margin-bottom: 6px;
  }
  ul {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
</style>
