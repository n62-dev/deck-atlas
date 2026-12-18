<script lang="ts">
  import type { ArchetypeMix } from '../../core/records'
  import { ARCHETYPES, archetypeName } from '../../core/styles'
  import StyleMap from './StyleMap.svelte'

  /**
   * The style on a deck's page, inside its card: the bar, the four numbers and the small map; without a style "No style yet." and, for
   * whoever may change the deck, "Add the style" (`onAdd`).
   */
  const { mix, mayChange, onAdd }: { mix: ArchetypeMix | null; mayChange: boolean; onAdd: () => void } = $props()
</script>

{#if mix}
  {@const shares = mix}
  <span class="bar" aria-hidden="true">
    {#each ARCHETYPES.filter(archetype => shares[archetype] > 0) as archetype (archetype)}
      <i style:flex={shares[archetype]} style:background="var(--{archetype})"></i>
    {/each}
  </span>
  <ul class="legend">
    {#each ARCHETYPES as archetype (archetype)}
      <li><i style:background="var(--{archetype})"></i>{archetypeName(archetype)} <b>{shares[archetype]}</b></li>
    {/each}
  </ul>
  <div class="map"><StyleMap {mix} /></div>
{:else}
  <p class="soft">No style yet.</p>
  {#if mayChange}
    <button type="button" class="btn" onclick={onAdd}>Add the style</button>
  {/if}
{/if}

<style>
  .soft {
    margin: 0;
    color: var(--soft);
  }
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 48px;
    margin-top: 12px;
    padding: 0 18px;
    border: 0;
    border-radius: 14px;
    background: var(--raised);
    color: var(--text);
    font-size: 15px;
    font-weight: 600;
  }
  .bar {
    display: flex;
    gap: 2px;
    height: 8px;
    border-radius: 4px;
    overflow: hidden;
  }
  .bar i {
    min-width: 0;
  }
  .map {
    margin-top: 10px;
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 16px;
    margin: 12px 0 0;
    padding: 0;
    font-size: 14px;
    list-style: none;
  }
  .legend li {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .legend i {
    width: 10px;
    height: 10px;
    border-radius: 50%;
  }
  .legend b {
    font-variant-numeric: tabular-nums;
  }
</style>
