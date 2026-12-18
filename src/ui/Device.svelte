<script lang="ts">
  import { arc } from './arc'
  import { followClock } from './follow-clock'

  /**
   * The atlas device on the home screen, from mockups/device.js: a few flat rings, drawn in -100 to 100. It fills its box. Its smaller
   * relatives round it are Orb.svelte. The rings turn slowly, once in 80 seconds, where the clock says (follow-clock.ts).
   */
  const STARTS = [0, 120, 240]

  /**
   * The ring's detail (Norman's R4 + R1, et-22): a whitish groove just inside the dark one, and a few thick ticks on the rim. A seat light
   * (30 px, centred on the rim) reaches in to 100 − 3000 / d % of the radius: 80 % on the smallest device (150 px, Chrome's zoom), 83 % at
   * 360 px wide, so the groove at 77.5 % stays clear everywhere. The ticks stand where no light sits with 2 to 6 players or Two-Headed
   * Giant (lights at AROUND in table-layout.ts), at least 12.5° from each, which clears a light on the smallest device: so they do with
   * Reduce motion, when the rings stand still. Turning, the rings carry them under a light now and then; its dark rim cuts them cleanly.
   */
  const GROOVE = 77.5
  const TICKS = [20, 75, 122.5, 160, 200, 237.5, 285, 340]

  let device: HTMLElement
  $effect(() => followClock(device))
</script>

<span class="device" aria-hidden="true" bind:this={device}>
  <i></i>
  <svg class="gear" viewBox="-100 -100 200 200">
    <circle class="groove" r="80" />
    {#each STARTS as start (start)}
      <path d={arc(71, start + 9, start + 111)} />
      <circle class="stud" r="3.4" cy="-71" transform="rotate({start})" />
    {/each}
    <circle class="detail" r={GROOVE} />
    {#each TICKS as tick (tick)}
      <path class="detail tick" d="M0 -89V-96" transform="rotate({tick})" />
    {/each}
  </svg>
</span>

<style>
  .device {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
  }
  .device > * {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  i {
    border-radius: 50%;
    background: var(--tile);
  }
  .gear {
    fill: none;
    stroke: #5b6069;
    stroke-width: 1.8;
    animation: turn 80s linear infinite reverse;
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
  .tick {
    stroke-width: 2.2;
  }
  @keyframes turn {
    to {
      transform: rotate(360deg);
    }
  }
</style>
