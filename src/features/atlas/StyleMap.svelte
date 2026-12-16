<script lang="ts">
  import type { ArchetypeMix } from '../../core/records'
  import { BEATS, CORNER_POINTS, mapShares, pointOf, TRIANGLE_HEIGHT, ZONES, type MapShares, type Point } from '../../core/style-map'
  import { archetypeName } from '../../core/styles'

  /**
   * The small triangle map of one style, on the deck page and while the style is entered: the zones, the arrows of the cycle and a dot
   * where the style lies. `hollow` while not all 100 points are given. The geometry is src/core/style-map.ts.
   */
  const { mix, hollow = false }: { mix: ArchetypeMix | null; hollow?: boolean } = $props()

  /** The triangle's side, in the units of the picture. */
  const SIDE = 200
  const at = (point: Point) => ({ x: point.x * SIDE, y: point.y * SIDE })
  const atShares = (shares: MapShares) => at(pointOf(shares))
  const pointsOf = (corners: readonly Point[]) => corners.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')

  const corner = { aggro: at(CORNER_POINTS.aggro), control: at(CORNER_POINTS.control), combo: at(CORNER_POINTS.combo) }
  const middle = atShares([1 / 3, 1 / 3, 1 / 3])
  const tempo = atShares([0.45, 0.45, 0.1])

  /** An arrow just outside an edge, pointing the way it wins. */
  const arrows = BEATS.map(([from, to]) => {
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

  const shares = $derived(mix && mapShares(mix))
  const dot = $derived(shares && atShares(shares))
</script>

<svg class="style-map" viewBox="-34 -26 268 {Math.ceil(SIDE * TRIANGLE_HEIGHT) + 58}" role="img" aria-label="The style on the triangle map">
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
  <text class="zone-name" x={middle.x} y={middle.y + 4}>Midrange</text>
  <text class="zone-name" transform="translate({tempo.x} {tempo.y}) rotate(60)" dy="3">Tempo</text>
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
    fill: color-mix(in srgb, var(--midrange) 20%, var(--tile));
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
