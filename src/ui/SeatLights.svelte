<script lang="ts">
  /**
   * Six sockets on the corners of the device's hexagon, always there, and while a new game is chosen a light in some of them, one for each seat
   * (Norman's J, et-50, mockups/seat-lights.js): all blue, Two-Headed Giant's teams too (et-22). They turn with the ring, in Device.svelte;
   * a light never moves, it only fades in or out in its socket. They don't say where a seat is at the table, they are balanced patterns.
   * A socket's rim in home's background colour cuts the device round its hole; outside the device's edge the rim is see-through (masked to
   * the disc), so a beam to a portal (Sockets.svelte) that a socket turns past stays whole up to the hole (Norman, 2026-12-21: a rim
   * painted over the beam showed it floating on top).
   */
  const { seats }: { seats: number } = $props()

  /** Which sockets light up for each number of players, from the top clockwise in the ring's own frame: 2 opposite, 3 a triangle, 4 a wide
   *  rectangle (top and bottom open), 5 all but the bottom, 6 all. */
  const LIT: Record<number, number[]> = { 2: [0, 3], 3: [0, 2, 4], 4: [1, 2, 4, 5], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] }

  const lit = $derived(LIT[seats] ?? [])
</script>

{#each [0, 1, 2, 3, 4, 5] as socket (socket)}
  <i class="seat-socket" style:--a="{socket * 60}deg"><i class="seat-light" class:on={lit.includes(socket)}></i></i>
{/each}

<style>
  /* 30 px with a 6 px rim, on the tip: 5 px inside the device's edge, so the chosen type orb (1.32 times, 10.5 px off the edge) never
     covers one passing under it. A dark cut-out with a faint edge, the light filling it. */
  .seat-socket {
    position: absolute;
    left: calc(50% - 15px);
    top: calc(50% - 15px);
    width: 30px;
    height: 30px;
    border-radius: 50%;
    border: 6px solid transparent;
    background: #07080a padding-box;
    box-shadow: inset 0 0 0 1px #343840;
    transform: rotate(var(--a)) translateY(calc(var(--d) * -0.5 + 5px));
    pointer-events: none;
  }
  /* The rim, only where it lies on the device: the disc's middle is d / 2 - 5 px below the socket's in its own (turned) frame. */
  .seat-socket::before {
    content: '';
    position: absolute;
    inset: -6px;
    border: 6px solid var(--color-bg);
    border-radius: 50%;
    --on-disc: radial-gradient(circle calc(var(--d) / 2) at 50% calc(50% + var(--d) / 2 - 5px), #000 calc(100% - 0.75px), transparent);
    -webkit-mask-image: var(--on-disc);
    mask-image: var(--on-disc);
  }
  .seat-light {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: var(--portal);
    opacity: 0;
    transition: opacity 0.25s;
  }
  .seat-light.on {
    opacity: 1;
  }
</style>
