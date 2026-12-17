<script lang="ts">
  import { AREAS } from './areas'

  /**
   * The device's core on home: Battlefield, or "New game" with the chosen type's line while a new game is chosen. It glows inside while
   * it is pressed.
   */
  const { choosing, line, onclick }: { choosing: boolean; line: string | undefined; onclick: () => void } = $props()

  const battlefield = AREAS[1]
  let pressed = $state(false)
</script>

<button
  type="button"
  class="core"
  class:lit={pressed}
  aria-label={battlefield.label}
  disabled={choosing}
  {onclick}
  onpointerdown={() => (pressed = true)}
  onpointerup={() => (pressed = false)}
  onpointercancel={() => (pressed = false)}
  onpointerleave={() => (pressed = false)}
>
  <battlefield.Icon />
  {#if choosing}<b>New game</b><small>{line}</small>{:else}<b>{battlefield.label}</b><small>{battlefield.hint}</small>{/if}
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
    transition: scale 0.35s var(--spring);
  }
  .core > :global(svg) {
    width: 26px;
    height: 26px;
    color: var(--portal);
  }
  .core b {
    font-size: 16px;
  }
  small {
    font-size: 12px;
    color: var(--soft);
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
  @media (hover: hover) {
    .core:not(:disabled):hover::before {
      opacity: 1;
    }
  }

  @media (max-height: 700px) {
    .core b {
      font-size: 13px;
    }
    .core small {
      display: none;
    }
  }
</style>
