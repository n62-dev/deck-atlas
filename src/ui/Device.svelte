<script lang="ts">
  import { arc } from './arc'
  import { followClock } from './follow-clock'
  import SeatLights from './SeatLights.svelte'
  import { settle } from './settle'

  /**
   * The atlas device on the home screen, from mockups/device.js: a few flat rings, drawn in -100 to 100. It fills its box. Its smaller
   * relatives round it are Orb.svelte. The rings turn slowly, once in 80 seconds, where the clock says (follow-clock.ts). While a new game
   * is chosen (Norman's J, et-50, mockups/seat-lights.js) the inner section glows and the inner ring turns the other way; the seat lights
   * ride in the sockets on the hexagon's corners (SeatLights.svelte).
   */
  const { choosing, seats }: { choosing: boolean; seats: number } = $props()

  const STARTS = [0, 120, 240]

  /**
   * The ring's detail (Norman's R4 + R1, et-22; a star from his sketch in et-47, a hexagon since 2026-12-18: with 6 points the star's
   * dips sat only 2 units inside straight sides): a whitish groove just inside the dark one, and on the band outside it a thin hexagon
   * whose corners touch 96.5, its sides passing 83.6 from the middle, clear of the dark groove at 80. A socket for a seat light sits on
   * each corner.
   */
  const GROOVE = 77.5
  const HEXAGON = `M${[0, 60, 120, 180, 240, 300]
    .map(deg => `${(96.5 * Math.sin((deg * Math.PI) / 180)).toFixed(2)} ${(-96.5 * Math.cos((deg * Math.PI) / 180)).toFixed(2)}`)
    .join('L')}Z`

  let device: HTMLElement
  let outer: HTMLElement
  $effect(() => followClock(device))
  const still = () => document.documentElement.hasAttribute('data-reduce-motion')

  /**
   * The rings turn on by `power` thirds of a round, slowing down, and stay there (they jumped back at the end before et-50). By `rotate`,
   * so the clock's turn (`transform`) goes on under it.
   */
  export function spin(power: number) {
    if (still()) return
    const from = parseFloat(getComputedStyle(outer).rotate) || 0
    const to = from - 120 * power
    outer.style.rotate = `${to % 360}deg`
    outer.animate([{ rotate: `${from}deg` }, { rotate: `${to}deg` }], { duration: 1300, easing: settle(2) })
  }
</script>

<span class="device" aria-hidden="true" bind:this={device}>
  <i class="disc"></i>
  <i class="glow" class:on={choosing}></i>
  <span class="outer" bind:this={outer}>
    <svg class="lines" viewBox="-100 -100 200 200">
      <circle class="groove" r="80" />
      <circle class="detail" r={GROOVE} />
      <path class="detail" d={HEXAGON} />
    </svg>
    <span class="inner" class:against={choosing}>
      <span class="bend">
        <svg class="lines" viewBox="-100 -100 200 200">
          {#each STARTS as start (start)}
            <path d={arc(71, start + 9, start + 111)} />
            <circle class="stud" r="3.4" cy="-71" transform="rotate({start})" />
          {/each}
        </svg>
      </span>
    </span>
    <SeatLights {seats} />
  </span>
</span>

<style>
  .device {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
  }
  .device > *,
  .inner,
  .bend,
  .lines {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .disc {
    border-radius: 50%;
    background: var(--tile);
  }
  /* While choosing, the inner section (inside the whitish groove) glows as the core does when pressed, a little more (et-50): under the
     ring's lines, and again in the core over its grey (HomeCore.svelte), one gradient over both (--inner-glow, Home.svelte). */
  .glow {
    inset: 11.25%; /* the whitish groove, 77.5 */
    width: auto;
    height: auto;
    border-radius: 50%;
    background: var(--inner-glow);
    opacity: 0;
    transition: opacity 0.7s cubic-bezier(0.37, 0, 0.63, 1);
  }
  .glow.on {
    opacity: 1;
  }
  .outer {
    animation: turn 80s linear infinite reverse;
  }
  /*
   * The inner ring (arcs and studs) turns with the outer one, as one. While choosing it turns the other way, 3 times as fast as the outer
   * ring, eased over in 0.7 s as the window opens and back as it closes (a raised cosine). It sits in the outer ring, so it turns against
   * it at 4 times its pace, once in 20 s clockwise, paused at rest. Starting and stopping at once would jerk: the bend takes back what full
   * speed runs ahead of the eased start in 0.7 s (6.3°, on the curve x + sin(πx)/π, within 0.03°) and gives it again when it stops. Only
   * transform, so the compositor does it alone; drawn anew or woken it stands where the clock says, as the
   * others do (follow-clock.ts). Reduce motion: nothing turns or bends.
   */
  .inner {
    animation: turn 20s linear infinite paused;
  }
  .inner.against {
    animation-play-state: running;
  }
  .bend {
    transition: transform 0.7s cubic-bezier(0.42, 0.84, 0.57, 1);
  }
  .against .bend {
    transform: rotate(-6.3deg);
  }
  :global([data-reduce-motion]) .bend {
    transform: none !important;
  }
  .lines {
    fill: none;
    stroke: #5b6069;
    stroke-width: 1.8;
  }
  .groove {
    stroke: #3f434a;
    stroke-width: 1.2;
  }
  .stud {
    fill: var(--portal);
    stroke: none;
  }
  .detail {
    stroke: rgb(232 238 244 / 0.34);
    stroke-width: 1.1;
  }
  @keyframes turn {
    to {
      transform: rotate(360deg);
    }
  }
</style>
