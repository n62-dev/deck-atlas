<script lang="ts">
  import type { RankingView, Standing } from '../../core/standings'
  import ArtCredit from '../../ui/ArtCredit.svelte'
  import type { CardArt } from '../../ui/card-art'
  import Fold from '../../ui/Fold.svelte'
  import Help from '../../ui/Help.svelte'
  import RankRow from './RankRow.svelte'

  /**
   * The ranking under Chronicle's chips: the "?" that says what the number is, the rows with a place, and below them, folded as Atlas's
   * "Other", those with fewer than 5 games (Norman, 2026-12-18). "Other" opens by itself when nobody has a place, as there is nothing else
   * to show; `other` is whether it was opened by hand, kept by Chronicle while the app runs. `chosen` says that a chip narrows the games.
   */
  let { view, ranked, few, chosen, other = $bindable(), artOf, onDeck, onPlayer }: {
    view: RankingView
    ranked: Standing[]
    few: Standing[]
    chosen: boolean
    other: boolean
    artOf: (deck: NonNullable<Standing['deck']>) => CardArt[]
    onDeck: (id: string) => void
    onPlayer: (id: string) => void
  } = $props()
</script>

{#snippet rows(list: Standing[])}
  <ul class="ranks">
    {#each list as row (row.id)}
      {#if row.deck}
        {@const deck = row.deck}
        <RankRow {row} pictures={artOf(deck)} onOpen={() => onDeck(deck.id)} />
      {:else}
        <RankRow {row} onOpen={() => onPlayer(row.id)} />
      {/if}
    {/each}
  </ul>
{/snippet}

<!-- The chip says the table size; the "?" says what the number is. -->
<div class="rank-help">
  <Help label="About the win rate">
    <p>
      The win rate is how often a {view === 'decks' ? 'deck' : 'player'} wins, worked out for a table of 4 so that games at other table sizes
      count fairly.
    </p>
    <p>With a table size chosen, it is the plain win rate there.</p>
    <p>Below 5 games there is no place yet.</p>
  </Help>
</div>
{#if ranked.length}
  {@render rows(ranked)}
{:else}
  <p class="none">Nobody has 5 games {chosen ? 'with this choice' : 'yet'}.</p>
{/if}
{#if few.length}
  <Fold class="other" label="Other" count={few.length} open={other || !ranked.length} onToggle={open => ranked.length && (other = open)}>
    <p class="few-line">Fewer than 5 games, no place yet</p>
    {@render rows(few)}
  </Fold>
{/if}
{#if view === 'decks'}<ArtCredit />{/if}

<style>
  /* The "?" above the percentages, at the place of the old heading; its tap area reaches into the space round it. */
  .rank-help {
    display: flex;
    justify-content: flex-end;
    margin: 4px 2px -4px;
  }
  .ranks {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .few-line {
    margin: 0 8px 8px;
    color: var(--soft);
    font-size: 13px;
  }
  .none {
    margin: 0;
    padding: 18px 8px;
    color: var(--soft);
  }
</style>
