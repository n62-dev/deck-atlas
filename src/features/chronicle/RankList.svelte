<script lang="ts">
  import type { RankingView, Standing } from '../../core/standings'
  import ArtCredit from '../../ui/ArtCredit.svelte'
  import type { CardArt } from '../../ui/card-art'
  import Fold from '../../ui/Fold.svelte'
  import Help from '../../ui/Help.svelte'
  import RankRow from './RankRow.svelte'

  /**
   * The ranking under Chronicle's chips: a narrow line "Win rate" and "Won" over the rows' columns, with the "?" that says what the number is
   * at its end (Norman, fb-7), the rows with a place, and below them, folded as Atlas's
   * "Other", those with fewer than 5 games, a dot where the place would stand (Norman, 2026-12-18; fb-7). "Other" opens by itself when
   * nobody has a place, as there is nothing else to show; `other` is whether it was opened by hand, kept by Chronicle while the app runs. `chosen` says that a chip narrows the games.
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
<div class="rank-head">
  <span class="column">Win rate</span><span class="column">Won</span>
  <span class="help-place"><Help label="About the win rate">
    <p>
      The win rate is how often a {view === 'decks' ? 'deck' : 'player'} wins, worked out for a table of 4 so that games at other table sizes
      count fairly.
    </p>
    <p>With table sizes chosen, it is the plain win rate over the games at those sizes.</p>
    <p>A dot instead of a place means fewer than 5 games, no place yet.</p>
  </Help></span>
</div>
{#if ranked.length}
  {@render rows(ranked)}
{:else}
  <p class="none">Nobody has 5 games {chosen ? 'with this choice' : 'yet'}.</p>
{/if}
{#if few.length}
  <Fold class="other" label="Other" count={few.length} open={other || !ranked.length} onToggle={open => ranked.length && (other = open)}>
    {@render rows(few)}
  </Fold>
{/if}
{#if view === 'decks'}<ArtCredit />{/if}

<style>
  /* Over the rows' percentage and record columns (RankRow.svelte), so no row is spent on the "?" alone. The "?" stands at the line's end,
     just past the rows' edge; its 48 px tap area reaches into the space round it. */
  .rank-head {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 46px 72px;
    gap: 10px;
    margin: 12px 0 6px;
    padding: 0 14px 0 10px;
    color: var(--soft);
    font-size: 12px;
    line-height: 24px;
  }
  .column {
    text-align: right;
    white-space: nowrap;
  }
  .column:first-child {
    grid-column: 2;
  }
  /* Its 48 px button centred on the 24 px line and ending at the screen's edge, the icon at its right, 6 px past the rows' edge. No
     transform, which would hold the panel's fixed backdrop inside it. */
  .help-place {
    position: absolute;
    top: -12px;
    right: -18px;
    display: flex;
  }
  .help-place :global(.help) {
    justify-items: end;
    padding-right: 6px;
  }
  @media (max-width: 360px) {
    .rank-head {
      grid-template-columns: minmax(0, 1fr) 40px 64px;
      gap: 8px;
    }
  }
  /* Narrower still the record goes under the percentage (RankRow.svelte): one line "Win rate · Won" over both. */
  @media (max-width: 300px) {
    .rank-head {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .column:first-child::after {
      content: ' · Won';
    }
    .column + .column {
      display: none;
    }
  }
  .ranks {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .none {
    margin: 0;
    padding: 18px 8px;
    color: var(--soft);
  }
</style>
