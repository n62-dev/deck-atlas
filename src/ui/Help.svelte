<script lang="ts">
  import { CircleQuestionMark } from '@lucide/svelte'
  import { onDestroy, type Snippet } from 'svelte'
  import Overlay from './Overlay.svelte'
  import { PressTracker, swallowClick } from './press'

  /**
   * The one way to explain something that isn't self-explanatory (tx-1): a small "?" next to it, and a tap opens a short panel. Back, Escape
   * or a tap beside it closes the panel. `label` is the spoken name of both, such as "About turn order balance". It opens as the finger
   * lifts, like the table's buttons, since the browser's click can go missing while another finger is down.
   */
  const { label, children }: { label: string; children: Snippet } = $props()

  let open = $state(false)
  const presses = new PressTracker()
  onDestroy(() => presses.cancelAll())

  function down(event: PointerEvent) {
    if (event.button !== 0) return
    const button = event.currentTarget as HTMLElement
    if (button.hasPointerCapture(event.pointerId)) button.releasePointerCapture(event.pointerId)
    // The click that follows would land on the panel's backdrop, or what lies under it.
    presses.start(event.pointerId, () => (swallowClick(), (open = true)))
  }
</script>

<svelte:window onblur={() => presses.cancelAll()} />

<button
  type="button"
  class="help"
  aria-label={label}
  aria-haspopup="dialog"
  onpointerdown={down}
  onpointerup={event => presses.end(event.pointerId)}
  onpointerleave={event => presses.cancel(event.pointerId)}
  onpointercancel={event => presses.cancel(event.pointerId)}
  onclick={event => event.detail === 0 && (open = true)}
>
  <CircleQuestionMark />
</button>
{#if open}
  <Overlay onClose={() => (open = false)}>
    <div class="help-panel" role="dialog" aria-modal="true" aria-label={label}>{@render children()}</div>
  </Overlay>
{/if}

<style>
  /* Positioned, so that it lies above a line that reaches into it (the heads in Settings) and keeps its whole tap area. */
  .help {
    position: relative;
    display: inline-grid;
    flex: none;
    place-items: center;
    width: 48px;
    height: 48px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--soft);
    touch-action: manipulation;
  }
  .help :global(svg) {
    width: 20px;
    height: 20px;
  }
  .help:active {
    background: var(--raised);
  }
  .help:focus-visible {
    outline: 2px solid var(--portal);
    outline-offset: -2px;
  }
  .help-panel {
    width: min(100vw - 20px, 420px);
    max-height: calc(100dvh - 24px);
    overflow-y: auto;
    padding: 1.1rem 1.25rem;
    border-radius: 1.25rem;
    background: var(--tile);
    color: var(--text);
    font-size: 0.9375rem;
    line-height: 1.45;
    text-align: left;
  }
  .help-panel :global(p) {
    margin: 0;
  }
  .help-panel :global(p + p) {
    margin-top: 0.6rem;
  }
</style>
