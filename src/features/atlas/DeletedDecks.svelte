<script lang="ts">
  import type { ListedDeck } from '../../core/deck-list'
  import type { CardArt } from '../../ui/card-art'
  import Fold from '../../ui/Fold.svelte'
  import DeckRow from './DeckRow.svelte'

  /**
   * "Deleted decks", folded at the end of the list, only when there is one. A tap on a deck opens its page, with Restore and "Delete for
   * good" for whoever may. See "Restoring a deleted deck" in docs/atlas-design.md.
   */
  const { decks, artOf, onRow }: { decks: ListedDeck[]; artOf: (deck: ListedDeck['deck']) => CardArt[]; onRow: (id: string) => void } = $props()
</script>

{#if decks.length}
  <Fold class="deleted" label="Deleted decks" count={decks.length}>
    <ul>
      {#each decks as listed (listed.deck.id)}
        <DeckRow {listed} pictures={artOf(listed.deck)} onOpen={() => onRow(listed.deck.id)} />
      {/each}
    </ul>
  </Fold>
{/if}

<style>
  ul {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
</style>
