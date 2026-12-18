<script lang="ts">
  import { followClock } from './follow-clock'

  /**
   * Home's background (Norman's B3, slower, et-22): three large dashed circles round the device, like its own rings, turning once in 10, 14
   * and 18 minutes, the middle one the other way, where the clock says (follow-clock.ts). Behind the device, inside its box, so they move and shrink with it while choosing and
   * with Chrome's zoom (fit-map.ts doesn't measure them). Each circle is its own element that only turns (transform), which the phone's
   * compositor does without drawing anything again. Still with Reduce motion (the app's rule stops every animation); paused and dimmer with burn-in protection, so nothing jumps when it is
   * turned off. Home clips them at the screen's edges. No taps.
   */
  const ORBITS = [
    { size: 1.05, dash: '5 9', minutes: 10 },
    { size: 1.5, dash: '2 7', minutes: 14 },
    { size: 2.05, dash: '9 14', minutes: 18 },
  ]

  let orbits: HTMLElement
  $effect(() => followClock(orbits))
</script>

<span class="orbits" aria-hidden="true" bind:this={orbits}>
  {#each ORBITS as { size, dash, minutes } (size)}
    <svg viewBox="-100 -100 200 200" style:--size={size} style:--time="{minutes * 60}s">
      <circle r="99" stroke-dasharray={dash} vector-effect="non-scaling-stroke" />
    </svg>
  {/each}
</span>

<style>
  .orbits {
    left: 50%;
    top: 50%;
    z-index: -1;
    pointer-events: none;
  }
  svg {
    position: absolute;
    left: calc(var(--d) * var(--size) * -1);
    top: calc(var(--d) * var(--size) * -1);
    width: calc(var(--d) * var(--size) * 2);
    height: calc(var(--d) * var(--size) * 2);
    overflow: visible;
    fill: none;
    stroke: rgb(127 208 240 / 0.14);
    stroke-width: 1.3;
    animation: turn var(--time) linear infinite;
  }
  svg:nth-child(2) {
    animation-direction: reverse;
  }
  :global([data-amoled]) svg {
    stroke: rgb(127 208 240 / 0.08);
    animation-play-state: paused;
  }
  @keyframes turn {
    to {
      transform: rotate(360deg);
    }
  }
</style>
