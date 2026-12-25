<script lang="ts">
  import type { RankingView, Standing } from '../../core/standings'
  import ArtCredit from '../../ui/ArtCredit.svelte'
  import type { CardArt } from '../../ui/card-art'
  import Fold from '../../ui/Fold.svelte'
  import RankRow from './RankRow.svelte'

  /**
   * The ranking under Chronicle's chips, as close to them as the list of games (the "?" about the number is beside the title, Norman,
   * 2026-12-19): the rows with a place, and below them, folded as Atlas's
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

{#if ranked.length}
  {@render rows(ranked)}
{:else if !few.length}
  <p class="none">No Free-for-all games {chosen ? 'with this choice' : 'yet'}.</p>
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
