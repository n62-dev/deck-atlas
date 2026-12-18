<script lang="ts">
  import type { Snippet } from 'svelte'
  import { arc } from './arc'
  import { followClock } from './follow-clock'

  /**
   * A small orb of the atlas device's family (mockups/device-family.js): a dark disc, the device's rings and three studs, and a hub in the
   * middle that holds an icon. It fills its box. The rings turn once in 40 seconds, all orbs by the clock (follow-clock.ts), so an orb that
   * is drawn anew doesn't jump; `anticlockwise` turns them the other way, for neighbours. Nothing turns with Reduce motion.
   * `still` (the table's orbs, et-43): the rings stand at a random angle instead, and `spin()` turns them for 1 s to a new one.
   */
  interface Props {
    anticlockwise?: boolean
    /** The radius of the rings and of the groove, out of 100; larger on the table's orbs, whose hub is larger. */
    ring?: number
    groove?: number
    stud?: number
    still?: boolean
    children?: Snippet
  }

  const { anticlockwise = false, ring = 71, groove = 80, stud = 7, still = false, children }: Props = $props()

  const STARTS = [0, 120, 240]
  /** Once round. */
  const TURN = 40_000

  let turner: HTMLElement
  /** Where a still orb's rings stand, in degrees; it counts on, so a spin always goes the orb's own way. */
  let angle = Math.random() * 360
  let spinning: Animation | null = null

  /**
   * A still orb's rings spin for 1 s, slowing down, to a new random angle 90° to 270° on in the orb's own direction, and stand there. With
   * Reduce motion they are only there. It uses `rotate`, not `transform`, as Reduce motion's rule below holds `transform` at none.
   */
  export function spin() {
    const from = parseFloat(getComputedStyle(turner).rotate) || angle
    angle = from + (anticlockwise ? -1 : 1) * (90 + Math.random() * 180)
    spinning?.cancel()
    turner.style.rotate = `${angle}deg`
    if (document.documentElement.hasAttribute('data-reduce-motion')) return
    spinning = turner.animate([{ rotate: `${from}deg` }, { rotate: `${angle}deg` }], { duration: 1000, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
  }

  $effect(() => {
    if (still) {
      turner.style.rotate = `${angle}deg`
      return () => spinning?.cancel()
    }
    // Where the clock says, so every orb stands where the others do. Reduce motion stops it in CSS (below). A box around
    // the rings turns, by transform, which the compositor does alone (et-22: Chrome redrew the rings turned by `rotate` every frame); the
    // rings' own transform stays free for a spin (flight.ts) and the way back's fan.
    const turning = turner.animate([{ transform: 'rotate(0deg)' }, { transform: `rotate(${anticlockwise ? -360 : 360}deg)` }], { duration: TURN, iterations: Infinity })
    const stop = followClock(turner)
    return () => {
      stop()
      turning.cancel()
    }
  })
</script>

<span class="orb" aria-hidden="true">
  <i class="disc"></i>
  <span class="turn" bind:this={turner}>
    <svg class="gear" viewBox="-100 -100 200 200">
      <circle class="groove" r={groove} />
      {#each STARTS as start (start)}
        <path d={arc(ring, start + 9, start + 111)} />
        <circle class="stud" r={stud} cy={-ring} transform="rotate({start})" />
      {/each}
    </svg>
  </span>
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
  /* The rings' box is square and turns, so its corners reach past the round orb: they mustn't take a finger meant for the life beside it
     (et-43's random angles showed it). The round disc under them takes the orb's taps. */
  .turn {
    pointer-events: none;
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
  :global([data-reduce-motion]) .turn {
    transform: none !important;
  }
  .hub {
    inset: var(--hub, 27%);
    border-radius: 50%;
    display: grid;
    place-content: center;
    background: var(--hub-bg, var(--strong));
    color: var(--hub-color, var(--on-strong));
    transition: inset 0.5s var(--settle-4), background 0.4s, color 0.4s;
  }
  .hub :global(svg) {
    width: var(--icon, 20px);
    height: var(--icon, 20px);
  }
</style>
