<script lang="ts">
  import { untrack } from 'svelte'
  import { outlinePath, shareNearest, shortWay } from './slim-outline'

  /**
   * The atlas device behind the big button of a table of 5 or 6: faint arcs that travel round the bar, and a bright arc on the side of
   * whoever's turn it is. It has the bar's box and draws round it, over the tiles' backgrounds and behind what stands on them, so the
   * lines pass behind the names.
   */
  const { active }: { active: number | null } = $props()

  const GROOVE = 14
  const ARCS = 8
  const MARK = 22
  /** Room round the bar for the lines and their glow. */
  const ROOM = 30

  let element: HTMLElement
  let width = $state(0)
  let height = $state(0)
  /** Where the bright arc is, in times round the bar. It counts on over the top. */
  let turned = $state(0)
  let pointed = false

  const [w, h] = $derived([width / 2, height / 2])

  $effect(() => {
    if (active === null || !width || !height) return
    const tile = element.closest('.table')?.querySelector(`[data-player-id="${active}"]`)?.getBoundingClientRect()
    if (!tile) return
    const bar = element.getBoundingClientRect()
    const to = shareNearest(tile.x + tile.width / 2 - bar.x - w, tile.y + tile.height / 2 - bar.y - h, w, h, MARK)
    turned = pointed ? shortWay(untrack(() => turned), to) : to
    pointed = true
  })
</script>

<span class="slim-device" aria-hidden="true" bind:this={element} bind:clientWidth={width} bind:clientHeight={height}>
  {#if width && height}
    <svg viewBox="{-w - ROOM} {-h - ROOM} {width + 2 * ROOM} {height + 2 * ROOM}" style:inset="{-ROOM}px">
      <g class="gear">
        <path class="groove" d={outlinePath(w, h, GROOVE)} />
        <path class="arcs" pathLength="400" d={outlinePath(w, h, ARCS)} />
        <path class="studs" pathLength="400" d={outlinePath(w, h, ARCS)} />
      </g>
      {#if active !== null}
        <g class="turnmark">
          <path class="arc" pathLength="360" d={outlinePath(w, h, MARK)} style:stroke-dashoffset={25 - turned * 360} />
          <path class="dot" pathLength="360" d={outlinePath(w, h, MARK)} style:stroke-dashoffset={-turned * 360} />
        </g>
      {/if}
    </svg>
  {/if}
</span>
