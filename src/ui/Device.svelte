<script module lang="ts">
  /** A piece of a circle of radius `r` round the middle, clockwise from `from` to `to` degrees, 0 at the top. The device is drawn in -100 to 100. */
  export function arc(r: number, from: number, to: number): string {
    const at = (degrees: number) => [r * Math.sin((degrees * Math.PI) / 180), -r * Math.cos((degrees * Math.PI) / 180)].map(v => v.toFixed(2)).join(' ')
    return `M${at(from)}A${r} ${r} 0 0 1 ${at(to)}`
  }
</script>

<script lang="ts">
  /**
   * The atlas device, from mockups/device.js: a few flat rings, as on the home screen, at the bottom edge as the way back, and faint behind
   * the big button of the table. It fills its box.
   */
  interface Props {
    /** The dark disc under the rings. */
    disc?: boolean
    /** The rings turn slowly, once in 80 seconds. */
    turning?: boolean
    /** Degrees the rings are turned by. */
    turn?: number
  }

  const { disc = true, turning = false, turn = 0 }: Props = $props()

  const STARTS = [0, 120, 240]
</script>

<span class="device" aria-hidden="true">
  {#if disc}<i></i>{/if}
  <svg class="gear" class:turning viewBox="-100 -100 200 200" style:transform={turn ? `rotate(${turn}deg)` : undefined}>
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
    transition: transform 0.25s;
  }
  .groove {
    stroke: #3f434a;
    stroke-width: 1.2;
  }
  .stud {
    fill: var(--portal);
    stroke: none;
  }
  .turning {
    animation: turn 80s linear infinite reverse;
  }
  @keyframes turn {
    to {
      transform: rotate(360deg);
    }
  }
</style>
