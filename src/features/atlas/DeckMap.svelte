<script lang="ts" module>
  let measuring: CanvasRenderingContext2D | null = null

  /** How wide a name is drawn, so that names can be kept apart. */
  function textWidth(text: string, size: number, bold: boolean): number {
    measuring ??= document.createElement('canvas').getContext('2d')
    if (!measuring) return text.length * size * 0.62
    measuring.font = `${bold ? 700 : 400} ${size}px ${getComputedStyle(document.body).fontFamily}`
    return measuring.measureText(text).width
  }
</script>

<script lang="ts">
  import type { ListedDeck } from '../../core/deck-list'
  import { deckDots, decksNear, dotName, dotNear, dotRadius, mapPlace, namedDots, placeNames, type Dot } from '../../core/deck-map'
  import MapGround from './MapGround.svelte'

  /**
   * The big triangle map: a dot for every deck with a style, at the size of its box. No zooming or moving. See "Triangle map" in
   * docs/atlas-design.md; where dots and names go is src/core/deck-map.ts. `found` are the decks a search or chip found, null when
   * nothing filters; the others fade. `every` names every dot where it fits (a computer); else only the chosen deck and those found.
   * `onTap` gets the decks near a tap or click; `onPoint` the deck a mouse points at.
   */
  const {
    decks,
    found,
    chosen,
    pointed,
    every,
    onTap,
    onPoint,
  }: {
    decks: ListedDeck[]
    found: Set<string> | null
    chosen: string | null
    pointed: string | null
    every: boolean
    onTap: (near: ListedDeck[]) => void
    onPoint: (id: string | null) => void
  } = $props()

  let width = $state(0)
  let height = $state(0)
  const at = $derived(mapPlace(width, height))
  const dots = $derived(deckDots(decks, at))

  const has = (dot: Dot, id: string | null) => id !== null && dot.decks.some(({ deck }) => deck.id === id)
  const faded = (dot: Dot) => found !== null && !dot.decks.some(({ deck }) => found.has(deck.id))
  /** Faded dots lie under the others, the chosen one on top. */
  const layer = (dot: Dot) => (has(dot, chosen) ? 3 : has(dot, pointed) ? 2 : faded(dot) ? 0 : 1)
  const drawn = $derived([...dots].sort((a, b) => layer(a) - layer(b)))
  const fontSize = $derived(every ? 13 : 12)
  const names = $derived(
    namedDots(dots, { chosen, pointed, found, every }).map(dot => ({ dot, width: textWidth(dotName(dot), fontSize, has(dot, chosen)) + 4 }))
  )
  // A found deck's name may cover faded dots. The chosen and the pointed deck count as found here: lit up, so no name covers them.
  const { placed, free } = $derived(
    placeNames(dots, names, { width, height }, fontSize + 3, dot => faded(dot) && !has(dot, chosen) && !has(dot, pointed))
  )

  /** Where a tap or the mouse is, in the map's pixels. */
  function spot(event: MouseEvent): [number, number] {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
    return [event.clientX - box.left, event.clientY - box.top]
  }
</script>

<!-- The list offers the same decks to a keyboard; the map is for eyes and fingers. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
  class="deck-map"
  bind:clientWidth={width}
  bind:clientHeight={height}
  onclick={event => onTap(decksNear(dots, ...spot(event)))}
  onpointermove={event => event.pointerType === 'mouse' && onPoint(dotNear(dots, ...spot(event))?.decks[0].deck.id ?? null)}
  onpointerleave={event => event.pointerType === 'mouse' && onPoint(null)}
>
  {#if width && height}
    <svg viewBox="0 0 {width} {height}" {width} {height} role="img" aria-label="Triangle map of the decks">
      <MapGround {at} {free} />
      {#each drawn as dot (dot.decks[0].deck.id)}
        {@const many = dot.decks.length > 1}
        <g
          class="dot"
          data-decks={dot.decks.map(({ deck }) => deck.id).join(' ')}
          class:chosen={has(dot, chosen)} class:pointed={has(dot, pointed)} class:faded={faded(dot)} transform="translate({dot.x} {dot.y})">
          {#if has(dot, chosen) || has(dot, pointed)}<circle class="halo" r={dotRadius(dot) + 6} />{/if}
          <circle r={dotRadius(dot)} />
          {#if many}<text class="count" y="4">{dot.decks.length}</text>{/if}
        </g>
      {/each}
      {#each [...placed] as [dot, box] (dot.decks[0].deck.id)}
        <text
          class="name"
          class:chosen={has(dot, chosen)}
          class:faded={faded(dot)}
          x={box.x + 2}
          y={box.y + box.height / 2}
          font-size={fontSize}>{dotName(dot)}</text
        >
      {/each}
    </svg>
  {/if}
</div>

<style>
  .deck-map {
    --map-under: var(--color-bg);
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    /* As the list (Atlas.svelte): no pinch. With `manipulation` an iPhone, which ignores the page's user-scalable=no, zoomed the page under
       two fingers on the map, and the way back ended up off the screen (Norman, 2026-12-21). Sideways moves are swipe.ts's. */
    touch-action: pan-y;
  }
  svg {
    position: absolute;
    inset: 0;
    display: block;
  }
  .dot circle {
    fill: #c3c8d0;
    stroke: var(--color-bg);
    stroke-width: 1.5;
  }
  .dot .count {
    fill: #16181b;
    font-size: 12px;
    font-weight: 800;
    text-anchor: middle;
  }
  .dot .halo {
    fill: none;
    stroke: var(--strong);
    stroke-width: 2;
    opacity: 0.9;
  }
  .dot.chosen circle:not(.halo) {
    fill: var(--strong);
  }
  .dot.pointed:not(.chosen) circle:not(.halo) {
    fill: #fff;
  }
  .dot.faded {
    opacity: 0.22;
  }
  .name {
    dominant-baseline: central;
    fill: var(--text);
    paint-order: stroke;
    stroke: var(--color-bg);
    stroke-width: 3px;
    stroke-linejoin: round;
  }
  .name.chosen {
    fill: var(--strong);
    font-weight: 700;
  }
  .name.faded {
    opacity: 0.3;
  }
</style>
