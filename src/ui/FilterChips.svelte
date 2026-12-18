<script lang="ts">
  import { Undo2, X } from '@lucide/svelte'
  import { chosenOf, clearAll, letGo, type FilterKind } from './filters'

  /**
   * The chosen filters on the page (et-45, design A of mockups/filters.html): a blue chip with × for each, which lets go of it, then how
   * many of all are shown ("3 of 18") and the undo arrow, which lets go of them all. Nothing while none is chosen. A sort other than the
   * default shows the same way. The filter window is FilterButton.svelte.
   */
  const { kinds, shown, total }: { kinds: FilterKind[]; shown: number; total: number } = $props()

  const chosen = $derived(chosenOf(kinds))
</script>

{#if chosen.length}
  <div class="chosen-filters" role="group" aria-label="Chosen filters">
    {#each chosen as { kind, value } (`${kind.label}/${value.key}`)}
      {@const name = value.chip ?? value.name}
      <button type="button" class="kit-chip chosen" aria-label="Remove {name}" onclick={() => letGo(kind, value.key)}
        ><span>{name}</span><X aria-hidden="true" /></button
      >
    {/each}
    <p class="count" aria-live="polite">
      {shown} of {total}<button type="button" class="kit-icon" aria-label="Clear" onclick={() => clearAll(kinds)}><Undo2 aria-hidden="true" /></button>
    </p>
  </div>
{/if}

<style>
  /* The chips wrap, 8 px apart where their tap areas meet; the count and the undo arrow at the end of the line. */
  .chosen-filters {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 6px;
  }
  .count {
    display: flex;
    align-items: center;
    margin: -4px 0 -4px auto;
    color: var(--soft);
    font-size: 14px;
    white-space: nowrap;
  }
</style>
