<script lang="ts">
  import { onDestroy, type Snippet } from 'svelte'
  import type { HTMLButtonAttributes } from 'svelte/elements'
  import { PressTracker, swallowClick } from '../../ui/press'

  interface Props extends HTMLButtonAttributes {
    onTap: () => void
    /** Called once when the finger stays down; then lifting it is no tap. */
    onHold?: () => void
    children?: Snippet
  }

  const { onTap, onHold, children, ...attributes }: Props = $props()

  // Acts when the finger is lifted, not on the browser's `click`: in Chromium a click went missing after a finger slid off a tile,
  // and with several people touching the screen at once.
  const presses = new PressTracker()
  onDestroy(() => presses.cancelAll())

  function start(event: PointerEvent) {
    if (event.button !== 0) return
    const button = event.currentTarget as HTMLElement
    if (button.hasPointerCapture(event.pointerId)) button.releasePointerCapture(event.pointerId)
    // The browser's click after a tap would land on what the tap brought up under the finger: Discard on a seat of the start screen.
    presses.start(event.pointerId, () => (swallowClick(), onTap()), onHold, false)
  }
</script>

<svelte:window onblur={() => presses.cancelAll()} />

<button
  type="button"
  {...attributes}
  style:touch-action="none"
  onpointerdown={start}
  onpointerup={event => presses.end(event.pointerId)}
  onpointerleave={event => presses.cancel(event.pointerId)}
  onpointercancel={event => presses.cancel(event.pointerId)}
  onclick={event => event.detail === 0 && onTap()}
>
  {@render children?.()}
</button>
