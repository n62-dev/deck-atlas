<script lang="ts">
  /**
   * A light on the device's rim for every seat of the new game, where it is at the table (`seatLights` in table-layout.ts), while choosing:
   * all blue, Two-Headed Giant's teams too (Norman, et-22). Six places, so a light that changes seat moves there. They come after the
   * beams in Home.svelte, so a light's dark rim (home's background) cuts a beam or a tick of the ring cleanly.
   */
  const { angles }: { angles: number[] } = $props()
</script>

{#each { length: 6 }, i (i)}
  <i class="seat-light" class:on={i < angles.length} style:--a="{angles[i] ?? 0}deg"></i>
{/each}

<style>
  .seat-light {
    left: calc(50% - 15px);
    top: calc(50% - 15px);
    width: 30px;
    height: 30px;
    border-radius: 50%;
    border: 6px solid var(--color-bg);
    background: var(--portal);
    opacity: 0;
    scale: 0.2;
    transform: rotate(var(--a)) translateY(0);
    transition: transform 0.5s var(--settle-6), scale 0.4s var(--settle-6), opacity 0.25s;
    pointer-events: none;
  }
  :global(.choosing) .seat-light.on {
    opacity: 1;
    scale: 1;
    transform: rotate(var(--a)) translateY(calc(var(--d) * -0.5));
  }
</style>
