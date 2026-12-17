<script lang="ts">
  import { onDestroy, type Snippet } from 'svelte'
  import type { HTMLButtonAttributes } from 'svelte/elements'
  import { PressTracker, swallowClick } from '../../ui/press'
  import { WAIT } from './waiting.svelte'

  interface Props extends HTMLButtonAttributes {
    onTap: () => void
    /** Called once when the finger stays down; then lifting it is no tap. */
    onHold?: () => void
    /**
     * End turn (not "Who starts?"): all fingers on it are one press, which acts once, when the first of them lifts; the next press starts
     * when every finger is off. For 0.6 s after it acts, taps do nothing, like "Out?" (a bounce, a quick double tap).
     */
    once?: boolean
    children?: Snippet
  }

  const { onTap, onHold, once = false, children, ...attributes }: Props = $props()

  // Acts when the finger is lifted, not on the browser's `click`: in Chromium a click went missing after a finger slid off a tile,
  // and with several people touching the screen at once.
  const presses = new PressTracker()
  onDestroy(() => presses.cancelAll())

  // With `once`: whether the press of the fingers now down has acted, and until when taps do nothing.
  let spent = false
  let quietUntil = 0
  function tap() {
    if (once) {
      if (spent || performance.now() < quietUntil) return
      spent = true
      quietUntil = performance.now() + WAIT
    }
    onTap()
  }

  function start(event: PointerEvent) {
    if (event.button !== 0) return
    if (!presses.pressing) spent = false
    const button = event.currentTarget as HTMLElement
    if (button.hasPointerCapture(event.pointerId)) button.releasePointerCapture(event.pointerId)
    // The browser's click after a tap would land on what the tap brought up under the finger: Discard on a seat of the start screen.
    presses.start(event.pointerId, () => (swallowClick(), tap()), onHold, false)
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
