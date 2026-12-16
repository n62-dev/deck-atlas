<script lang="ts">
  import type { ArchetypeMix } from '../../core/records'
  import { mapShares, pointOf, TRIANGLE_HEIGHT, type Point } from '../../core/style-map'
  import MapGround from './MapGround.svelte'

  /**
   * The small triangle map of one style, on the deck page and while the style is entered: the zones, the arrows of the cycle and a dot
   * where the style lies. `hollow` while not all 100 points are given. The geometry is src/core/style-map.ts.
   */
  const { mix, hollow = false }: { mix: ArchetypeMix | null; hollow?: boolean } = $props()

  /** The triangle's side, in the units of the picture. */
  const SIDE = 200
  const at = (point: Point) => ({ x: point.x * SIDE, y: point.y * SIDE })

  const shares = $derived(mix && mapShares(mix))
  const dot = $derived(shares && at(pointOf(shares)))
</script>

<svg class="style-map" viewBox="-34 -26 268 {Math.ceil(SIDE * TRIANGLE_HEIGHT) + 58}" role="img" aria-label="The style on the triangle map">
  <MapGround {at} />
  {#if dot}
    <g class="dot" class:hollow transform="translate({dot.x} {dot.y})">
      <circle class="halo" r="12" />
      <circle r="6.5" />
    </g>
  {/if}
</svg>

<style>
  .style-map {
    display: block;
    width: 100%;
    max-width: 300px;
    margin: 0 auto;
    overflow: visible;
  }
  .dot circle {
    fill: var(--strong);
  }
  .dot .halo {
    fill: none;
    stroke: var(--strong);
    stroke-width: 2;
    opacity: 0.9;
  }
  .dot.hollow circle:not(.halo) {
    fill: var(--tile);
    stroke: var(--strong);
    stroke-width: 2;
  }
</style>
