<script lang="ts">
  import { arc } from './arc'
  import { followClock } from './follow-clock'

  /**
   * The atlas device on the home screen, from mockups/device.js: a few flat rings, drawn in -100 to 100. It fills its box. Its smaller
   * relatives round it are Orb.svelte. The rings turn slowly, once in 80 seconds, where the clock says (follow-clock.ts).
   */
  const STARTS = [0, 120, 240]

  /**
   * The ring's detail (Norman's R4 + R1, et-22; the star from his sketch, et-47): a whitish groove just inside the dark one, and on the band
   * outside it a star of 8 points with hollow curved sides, one thin line: its tips touch 96.5, its dips 81.5, just clear of the dark
   * groove at 80. Seat lights (30 px, centred on the rim) sit over it while a new game is chosen; their dark rims cut it cleanly.
   */
  const GROOVE = 77.5
  const STAR = (() => {
    const points: string[] = []
    for (let deg = 0; deg < 360; deg += 0.5) {
      const tip = Math.abs(((deg / 45) % 1) * 2 - 1) // 1 at a tip, 0 in a dip
      const r = 81.5 + 15 * tip ** 3
      const a = (deg * Math.PI) / 180
      points.push(`${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`)
    }
    return `M${points.join('L')}Z`
  })()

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
    <path class="detail" d={STAR} />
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
  @keyframes turn {
    to {
      transform: rotate(360deg);
    }
  }
</style>
