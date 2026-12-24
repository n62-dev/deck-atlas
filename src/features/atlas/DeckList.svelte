<script lang="ts">
  import type { ListedDeck } from '../../core/deck-list'
  import type { CardArt } from '../../ui/card-art'
  import Fold from '../../ui/Fold.svelte'
  import DeckRow from './DeckRow.svelte'

  /**
   * The decks found, by name: the `favourites` (Norman's pick A, 2026-12-24) on top under a head of their own, then the others. Those without a style folded at the end in "Other" (et-40). It opens when tapped, or by itself when a search
   * or chip (`filtered`) found only such decks; without a filter it stays folded, also when no deck has a style. `artOf` gives a deck's commander art. `onRow` gets a tapped deck. On a computer `onPoint` gets the deck the mouse points at, and `chosen` and `pointed` are lit.
   */
  const {
    found,
    favourites,
    filtered,
    artOf,
    chosen,
    pointed,
    onRow,
    onPoint,
  }: {
    found: ListedDeck[]
    favourites: string[]
    filtered: boolean
    artOf: (deck: ListedDeck['deck']) => CardArt[]
    chosen: string | null
    pointed: string | null
    onRow: (id: string) => void
    onPoint?: (id: string | null) => void
  } = $props()

  const starred = $derived(found.filter(({ deck }) => favourites.includes(deck.id)))
  const others = $derived(found.filter(({ deck }) => !favourites.includes(deck.id)))
  const styled = $derived(others.filter(({ deck }) => deck.mix))
  const unstyled = $derived(others.filter(({ deck }) => !deck.mix))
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
  <p class="none">No decks match</p>
{:else}
  {#if starred.length}
    <h2 class="kit-head first">Favourites</h2>
    {@render rows(starred)}
    {#if styled.length}<h2 class="kit-head">All decks</h2>{/if}
  {/if}
  {@render rows(styled)}
  {#if unstyled.length}
    <!-- Folded, unless a search or chip found only these. -->
    <Fold class="unstyled" label="Other" count={unstyled.length} open={filtered && !styled.length && !starred.length}>
      {@render rows(unstyled)}
    </Fold>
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
  .first {
    margin-top: 0;
  }
  .none {
    padding: 18px 8px;
    color: var(--soft);
  }
</style>
