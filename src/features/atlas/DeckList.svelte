<script lang="ts">
  import type { ListedDeck } from '../../core/deck-list'
  import type { CardArt } from '../../ui/card-art'
  import DeckRow from './DeckRow.svelte'

  /**
   * The decks found, by name; those without a style folded at the end in "No style yet". It opens when tapped, or by itself when a search
   * or chip (`filtered`) found only such decks; without a filter it stays folded, also when no deck has a style. `artOf` gives a deck's commander art. `onRow` gets a tapped deck. On a computer `onPoint` gets the deck the mouse points at, and `chosen` and `pointed` are lit.
   */
  const {
    found,
    filtered,
    artOf,
    chosen,
    pointed,
    onRow,
    onPoint,
    onClear,
  }: {
    found: ListedDeck[]
    filtered: boolean
    artOf: (deck: ListedDeck['deck']) => CardArt[]
    chosen: string | null
    pointed: string | null
    onRow: (id: string) => void
    onPoint?: (id: string | null) => void
    onClear: () => void
  } = $props()

  const styled = $derived(found.filter(({ deck }) => deck.mix))
  const unstyled = $derived(found.filter(({ deck }) => !deck.mix))
</script>

{#snippet rows(decks: ListedDeck[])}
  <ul class="decks">
    {#each decks as listed (listed.deck.id)}
      {@const id = listed.deck.id}
      <DeckRow
        {listed}
        pictures={artOf(listed.deck)}
        chosen={chosen === id}
        pointed={pointed === id}
        onOpen={() => onRow(id)}
        onPoint={onPoint && (on => onPoint(on ? id : null))}
      />
    {/each}
  </ul>
{/snippet}

{#if !found.length}
  <p class="none">No deck matches. <button type="button" class="link" onclick={onClear}>Clear the search</button></p>
{:else}
  {@render rows(styled)}
  {#if unstyled.length}
    <!-- Folded, unless a search or chip found only these. -->
    <details class="unstyled" open={filtered && !styled.length}>
      <summary>No style yet <span>{unstyled.length}</span></summary>
      {@render rows(unstyled)}
    </details>
  {/if}
{/if}

<style>
  .decks {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .unstyled {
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
  .unstyled[open] summary {
    margin-bottom: 6px;
  }
  .none {
    padding: 18px 8px;
    color: var(--soft);
  }
  .link {
    min-height: 36px;
    padding: 0 6px;
    border: 0;
    background: none;
    color: var(--portal);
    font-weight: 600;
  }
</style>
