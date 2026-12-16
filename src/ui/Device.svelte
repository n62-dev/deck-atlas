<script lang="ts">
  import { arc } from './arc'

  /**
   * The atlas device on the home screen, from mockups/device.js: a few flat rings, drawn in -100 to 100. It fills its box. Its smaller
   * relatives round it are Orb.svelte. The rings turn slowly, once in 80 seconds.
   */
  const STARTS = [0, 120, 240]
</script>

<span class="device" aria-hidden="true">
  <i></i>
  <svg class="gear" viewBox="-100 -100 200 200">
    <circle class="groove" r="80" />
    {#each STARTS as start (start)}
      <path d={arc(71, start + 9, start + 111)} />
      <circle class="stud" r="3.4" cy="-71" transform="rotate({start})" />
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
  @keyframes turn {
    to {
      transform: rotate(360deg);
    }
  }
</style>
