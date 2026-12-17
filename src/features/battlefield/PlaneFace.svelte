<script lang="ts">
  import type { Face } from '../../core/planar-deck'

  /**
   * Our own drawings for the planar die (no Wizards symbols, docs/fan-content.md): a die before the first roll of a turn, the word Blank, a
   * burst for chaos (also for {CHAOS} in a card's text), the app's Planechase planet for planeswalk.
   */
  const { face }: { face: Face | 'die' } = $props()
</script>

{#if face === 'blank'}
  <b class="blank">Blank</b>
{:else}
  <svg class="face" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    {#if face === 'chaos'}
      <path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5M5.3 5.3l3.4 3.4M15.3 15.3l3.4 3.4M5.3 18.7l3.4-3.4M15.3 8.7l3.4-3.4" /><circle cx="12" cy="12" r="1.8" />
    {:else if face === 'planeswalk'}
      <circle cx="12" cy="12" r="5" /><path d="M17 9.5c3 .3 4.8 1.2 4.8 2.5 0 2-4.4 3.5-9.8 3.5S2.2 14 2.2 12c0-1.3 1.8-2.2 4.8-2.5" />
    {:else}
      <rect width="18" height="18" x="3" y="3" rx="2" /><path d="M16 8h.01M8 8h.01M8 16h.01M16 16h.01M12 12h.01" />
    {/if}
  </svg>
{/if}
