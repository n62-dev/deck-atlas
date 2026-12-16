<svelte:options namespace="svg" />

<script lang="ts">
  import type { Box } from '../../core/deck-map'
  import { BEATS, CORNER_POINTS, pointOf, ZONES, type MapShares, type Point } from '../../core/style-map'
  import { archetypeName } from '../../core/styles'

  /**
   * What both triangle maps draw under their dots: the zones, the outline, the arrows of the cycle, the corner names, "Midrange" and
   * "Tempo". `at` puts a place of the triangle (sides of 1) into the picture. A zone's name is left out where `free` says it would
   * cover something. The midrange zone covers the corners in `--map-under`, the colour beneath the map.
   */
  const { at, free = () => true }: { at: (point: Point) => Point; free?: (box: Box) => boolean } = $props()

  const atShares = (shares: MapShares) => at(pointOf(shares))
  const pointsOf = (corners: readonly Point[]) => corners.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')

  const corner = $derived({ aggro: at(CORNER_POINTS.aggro), control: at(CORNER_POINTS.control), combo: at(CORNER_POINTS.combo) })
  const middle = $derived(atShares([1 / 3, 1 / 3, 1 / 3]))
  const tempo = $derived(atShares([0.45, 0.45, 0.1]))

  /** An arrow just outside an edge, pointing the way it wins. */
  const arrows = $derived(
    BEATS.map(([from, to]) => {
      const [a, b] = [corner[from], corner[to]]
      const [x, y] = [(a.x + b.x) / 2, (a.y + b.y) / 2]
      const out = Math.hypot(x - middle.x, y - middle.y)
      return {
        label: `${archetypeName(from)} beats ${archetypeName(to).toLowerCase()}`,
        x: x + ((x - middle.x) / out) * 13,
        y: y + ((y - middle.y) / out) * 13,
        angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
      }
    })
  )
</script>

{#each ZONES as zone (zone.name)}
  <polygon class="zone {zone.name}" points={pointsOf(zone.corners.map(atShares))} />
{/each}
<polygon class="rim" points={pointsOf([corner.aggro, corner.control, corner.combo])} />
{#each arrows as arrow (arrow.label)}
  <path class="arrow" d="M-7 0H6M2 -4.5 6.5 0 2 4.5" transform="translate({arrow.x} {arrow.y}) rotate({arrow.angle})"><title>{arrow.label}</title></path>
{/each}
<text class="corner" x={corner.aggro.x} y={corner.aggro.y - 9} fill="var(--aggro)">Aggro</text>
<text class="corner" x={corner.combo.x} y={corner.combo.y + 21} fill="var(--combo)">Combo</text>
<text class="corner" x={corner.control.x} y={corner.control.y + 21} fill="var(--control)">Control</text>
{#if free({ x: middle.x - 28, y: middle.y - 8, width: 56, height: 16 })}
  <text class="zone-name" x={middle.x} y={middle.y + 4}>Midrange</text>
{/if}
{#if free({ x: tempo.x - 14, y: tempo.y - 14, width: 28, height: 28 })}
  <text class="zone-name" transform="translate({tempo.x} {tempo.y}) rotate(60)" dy="3">Tempo</text>
{/if}

<style>
  .zone {
    stroke: var(--line);
    stroke-width: 1;
  }
  .zone.aggro {
    fill: color-mix(in srgb, var(--aggro) 13%, transparent);
  }
  .zone.control {
    fill: color-mix(in srgb, var(--control) 13%, transparent);
  }
  .zone.combo {
    fill: color-mix(in srgb, var(--combo) 13%, transparent);
  }
  /* Midrange covers the corners without mixing colours; tempo is only a dashed line over them. */
  .zone.midrange {
    fill: color-mix(in srgb, var(--midrange) 20%, var(--map-under, var(--tile)));
    stroke: none;
  }
  .zone.tempo {
    fill: none;
    stroke: var(--soft);
    stroke-dasharray: 3 3;
    opacity: 0.7;
  }
  /* Not "outline", which is a Tailwind class. */
  .rim {
    fill: none;
    stroke: #5b6069;
    stroke-width: 1.5;
    stroke-linejoin: round;
  }
  .arrow {
    fill: none;
    stroke: var(--soft);
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  text {
    text-anchor: middle;
  }
  .corner {
    font-size: 13px;
    font-weight: 700;
  }
  .zone-name {
    fill: var(--soft);
    font-size: 11px;
    letter-spacing: 0.3px;
    opacity: 0.75;
  }
</style>
