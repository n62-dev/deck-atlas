<script lang="ts">
  import { partsOf, piecesOf, type Part, type PlaneCard } from '../../core/planes'
  import PlaneFace from './PlaneFace.svelte'

  /**
   * A plane's full text in the app's look: a paragraph each, the one that matters now marked (`marked`), mana and other symbols as grey
   * letter tokens, {CHAOS} as the die's own chaos burst.
   */
  const { card, marked = [] }: { card: Pick<PlaneCard, 'name' | 'text'>; marked?: Part[] } = $props()
</script>

{#each partsOf(card) as { text, part }, i (i)}
  <p class:marked={part !== null && marked.includes(part)} data-part={part}>
    {#if part === 'chaos'}<span class="token chaos"><PlaneFace face="chaos" /></span>{/if}
    {#each piecesOf(text) as piece, k (k)}
      {#if !piece.symbol}{piece.text}{:else if piece.text === 'CHAOS'}<span class="token chaos" aria-label="chaos"><PlaneFace face="chaos" /></span>{:else}<span class="token">{piece.text}</span>{/if}
    {/each}
  </p>
{/each}
