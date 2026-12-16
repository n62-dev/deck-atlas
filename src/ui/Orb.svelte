<script lang="ts">
  import type { Snippet } from 'svelte'
  import { arc } from './arc'

  /**
   * A small orb of the atlas device's family (mockups/device-family.js): a dark disc, the device's rings and three studs, and a hub in the
   * middle that holds an icon. It fills its box. The rings turn once in 40 seconds, all orbs on one clock, so an orb that is drawn anew
   * doesn't jump; `anticlockwise` turns them the other way, for neighbours. Nothing turns with Reduce motion.
   */
  interface Props {
    anticlockwise?: boolean
    /** The radius of the rings and of the groove, out of 100; larger on the table's orbs, whose hub is larger. */
    ring?: number
    groove?: number
    stud?: number
    children?: Snippet
  }

  const { anticlockwise = false, ring = 71, groove = 80, stud = 7, children }: Props = $props()

  const STARTS = [0, 120, 240]
  /** Once round. */
  const TURN = 40_000

  let gear: SVGSVGElement
  $effect(() => {
    // Started at the time origin of the page, so every orb stands where the others do. Reduce motion stops it in CSS (below).
    const turning = gear.animate([{ rotate: '0deg' }, { rotate: anticlockwise ? '-360deg' : '360deg' }], { duration: TURN, iterations: Infinity })
    turning.startTime = 0
    return () => turning.cancel()
  })
</script>

<span class="orb" aria-hidden="true">
  <i class="disc"></i>
  <svg class="gear" viewBox="-100 -100 200 200" bind:this={gear}>
    <circle class="groove" r={groove} />
    {#each STARTS as start (start)}
      <path d={arc(ring, start + 9, start + 111)} />
      <circle class="stud" r={stud} cy={-ring} transform="rotate({start})" />
    {/each}
  </svg>
  <span class="hub">{@render children?.()}</span>
</span>

<style>
  .orb {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 50%;
  }
  .orb > * {
    position: absolute;
    inset: 0;
  }
  .disc {
    border-radius: 50%;
    background: var(--tile);
  }
  .gear {
    width: 100%;
    height: 100%;
    fill: none;
    stroke: #5b6069;
    stroke-width: 1.3px;
  }
  .gear * {
    vector-effect: non-scaling-stroke;
  }
  .groove {
    stroke: #3f434a;
  }
  .stud {
    fill: var(--portal);
    stroke: none;
  }
  /* An author's !important rule wins over a running animation. */
  :global([data-reduce-motion]) .gear {
    rotate: none !important;
  }
  .hub {
    inset: var(--hub, 27%);
    border-radius: 50%;
    display: grid;
    place-content: center;
    background: var(--hub-bg, var(--strong));
    color: var(--hub-color, var(--on-strong));
    transition: inset 0.5s var(--spring), background 0.4s, color 0.4s;
  }
  .hub :global(svg) {
    width: var(--icon, 20px);
    height: var(--icon, 20px);
  }
</style>
