<script lang="ts">
  import { AREAS } from './areas'

  /**
   * The device's core on home: Battlefield, or "New game" while a new game is chosen. It glows inside while it is pressed, and a little
   * more while choosing, with the inner section round it (Device.svelte, et-50).
   */
  const { choosing, onclick }: { choosing: boolean; onclick: () => void } = $props()

  const battlefield = AREAS[1]
  let pressed = $state(false)
</script>

<button
  type="button"
  class="core"
  class:lit={pressed}
  class:choosing
  aria-label={battlefield.label}
  disabled={choosing}
  {onclick}
  onpointerdown={() => (pressed = true)}
  onpointerup={() => (pressed = false)}
  onpointercancel={() => (pressed = false)}
  onpointerleave={() => (pressed = false)}
>
  <battlefield.Icon />
  <b>{choosing ? 'New game' : battlefield.label}</b>
</button>

<style>
  .core {
    inset: calc((100% - var(--core)) / 2);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    isolation: isolate;
    overflow: hidden;
    border: 0;
    border-radius: 50%;
    background: var(--raised);
    color: var(--text);
    transition: scale 0.35s var(--settle-2);
  }
  .core > :global(svg) {
    width: 26px;
    height: 26px;
    color: var(--portal);
  }
  /* "Battlefield" grows with the core, so it fits in it on any phone: 13 px in a core of 100 px, 16 px from 123 px. */
  .core b {
    font-size: clamp(13px, var(--core) * 0.13, 16px);
  }
  .core.lit {
    scale: 0.96;
  }
  .core:disabled {
    cursor: default;
  }
  /* A soft glow inside while it is pressed, or a mouse is over it: light blue in the middle, grey towards the rim, nothing outside. */
  .core::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    border-radius: 50%;
    opacity: 0;
    transition: opacity 0.3s;
    background: radial-gradient(circle, rgb(134 208 238 / 0.5), rgb(134 208 238 / 0.2) 42%, rgb(134 208 238 / 0) 70%);
  }
  .core.lit::before {
    opacity: 1;
  }
  /* While choosing: the inner section's glow (--inner-glow, Home.svelte), over the grey and under the name, so it runs on from the ring. */
  .core::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    border-radius: 50%;
    opacity: 0;
    transition: opacity 0.7s cubic-bezier(0.37, 0, 0.63, 1);
    background: var(--inner-glow);
  }
  .core.choosing::after {
    opacity: 1;
  }
  @media (hover: hover) {
    .core:not(:disabled):hover::before {
      opacity: 1;
    }
  }
</style>
