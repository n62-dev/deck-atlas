<script lang="ts">
  import { CircleQuestionMark } from '@lucide/svelte'
  import { onDestroy, type Snippet } from 'svelte'
  import Overlay from './Overlay.svelte'
  import { PressTracker, swallowClick } from './press'

  /**
   * The one way to explain something that isn't self-explanatory (tx-1): a small "?" next to it, and a tap opens a short panel. Back, Escape
   * or a tap beside it closes the panel. `label` is the spoken name of both, such as "About turn order balance". It opens as the finger
   * lifts, like the table's buttons, since the browser's click can go missing while another finger is down.
   * `icon` takes the place of the "?" where the thing itself is an icon (a server on the group's page).
   */
  const { label, icon, children }: { label: string; icon?: Snippet; children: Snippet } = $props()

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
  class="kit-icon help"
  aria-label={label}
  aria-haspopup="dialog"
  onpointerdown={down}
  onpointerup={event => presses.end(event.pointerId)}
  onpointerleave={event => presses.cancel(event.pointerId)}
  onpointercancel={event => presses.cancel(event.pointerId)}
  onclick={event => event.detail === 0 && (open = true)}
>
  {#if icon}{@render icon()}{:else}<CircleQuestionMark />{/if}
</button>
{#if open}
  <Overlay onClose={() => (open = false)}>
    <div class="help-panel" role="dialog" aria-modal="true" aria-label={label}>{@render children()}</div>
  </Overlay>
{/if}

<style>
  /* The kit's icon button (C7). Positioned, so that it lies above a line that reaches into it (the heads in Settings) and keeps its whole
     tap area. */
  .help {
    position: relative;
    touch-action: manipulation;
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
