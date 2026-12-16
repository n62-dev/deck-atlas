<script lang="ts">
  import type { ArchetypeMix } from '../../core/records'
  import { ARCHETYPES } from '../../core/styles'

  /** A style as one thin flat bar, as wide as its place: in a row of the list and on the map's card. */
  const { mix }: { mix: ArchetypeMix } = $props()
</script>

<span class="bar" aria-hidden="true">
  {#each ARCHETYPES.filter(archetype => mix[archetype] > 0) as archetype (archetype)}
    <i style:flex={mix[archetype]} style:background="var(--{archetype})"></i>
  {/each}
</span>

<style>
  .bar {
    display: flex;
    gap: 2px;
    height: 4px;
    border-radius: 2px;
    overflow: hidden;
  }
  .bar i {
    min-width: 0;
  }
</style>
