<script lang="ts">
  import { ArrowRight } from '@lucide/svelte'
  import { onMount } from 'svelte'
  import { arrowSpot } from './table-layout'

  /**
   * The blue arrow from the first player to the second on the game table, as on the start screen, until the first turn ends (Norman,
   * 2026-12-19): on the line between their tiles (`arrowSpot`). It catches no taps.
   */
  const { first, second }: { first: number; second: number } = $props()

  let element: HTMLDivElement
  let spot = $state({ x: 0, y: 0, turn: 0 })

  /** In px from the table's corner; it keeps clear of the two names, scry and mana on the two tiles, and the big button and its orbs. */
  function place() {
    const table = element.parentElement!
    const origin = table.getBoundingClientRect()
    const box = (el: Element) => {
      const { x, y, width, height } = el.getBoundingClientRect()
      return { x: x - origin.x, y: y - origin.y, width, height }
    }
    const tiles = [first, second].map(seat => table.querySelector(`[data-player-id="${seat}"]`)!)
    const big = box(table.querySelector('.strip .middle')!)
    const clear = [...tiles.flatMap(tile => [...tile.querySelectorAll('[data-player-name], .bonus')]), ...table.querySelectorAll('.strip :is(.middle, .torb)')].map(box)
    spot = arrowSpot(box(tiles[0]), box(tiles[1]), { x: big.x + big.width / 2, y: big.y + big.height / 2 }, clear)
  }
  onMount(() => {
    const watch = new ResizeObserver(place)
    watch.observe(element.parentElement!)
    return () => watch.disconnect()
  })
  $effect(() => {
    void [first, second]
    place()
  })
</script>

<div class="turn-arrow" aria-hidden="true" bind:this={element} style:left="{spot.x}px" style:top="{spot.y}px">
  <ArrowRight style="transform: rotate({spot.turn}rad)" />
</div>
