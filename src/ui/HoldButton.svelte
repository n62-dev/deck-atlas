<script lang="ts">
  import { onDestroy, untrack, type Snippet } from 'svelte'
  import { SvelteSet } from 'svelte/reactivity'
  import type { HTMLButtonAttributes } from 'svelte/elements'
  import { COUNT_HOLD, PressTracker } from './press'

  interface Props extends HTMLButtonAttributes {
    /** Called with 1 for a tap, and with 5 again and again while held, at the pace of `COUNT_HOLD`. */
    onPress: (amount: number) => void
    /**
     * Shared by buttons of which only one finger at a time counts (the style's − and +). Such a button calls `onPress(1)` as the finger
     * goes down, and again and again while it stays; lifting it adds nothing. `cancelAll` on it stops the count.
     */
    oneFinger?: PressTracker
    children?: Snippet
  }

  const { onPress, oneFinger, children, ...attributes }: Props = $props()

  const shared = untrack(() => oneFinger)
  const presses = shared ?? new PressTracker(COUNT_HOLD)
  onDestroy(() => presses.cancelAll())

  /**
   * The fingers down on this button, for `data-pressed`, which the table's halves light up by. Not `:active`: after a tap the phone's browser
   * makes what then lies under the finger active for a moment, a half under the turn order balance's mana or under the player window's X
   * once that is gone (et-33).
   */
  const fingers = new SvelteSet<number>()

  function start(event: PointerEvent) {
    if (event.button !== 0) return
    fingers.add(event.pointerId)
    // Touch keeps sending events to the button it started on; let go, so sliding off cancels the press.
    const button = event.currentTarget as HTMLElement
    if (button.hasPointerCapture(event.pointerId)) button.releasePointerCapture(event.pointerId)
    if (!shared) return presses.start(event.pointerId, () => onPress(1), () => onPress(5))
    if (presses.pressing) return
    presses.start(event.pointerId, () => {}, () => onPress(1))
    onPress(1)
  }

  const end = (event: PointerEvent) => {
    fingers.delete(event.pointerId)
    presses.end(event.pointerId)
  }
  // A keyboard has no fingers: its click is a tap. Touch and mouse clicks come after the press has been counted.
  const key = (event: MouseEvent) => event.detail === 0 && onPress(1)
  const cancel = (event: PointerEvent) => {
    fingers.delete(event.pointerId)
    presses.cancel(event.pointerId)
  }
  const cancelAll = () => {
    fingers.clear()
    presses.cancelAll()
  }
</script>

<!--
  A finger can also lift somewhere else: on a window another player opened over the button. Then the button may get neither pointerup nor
  pointerleave, so the window ends the press; the button's own pointerup comes first. A pointercancel reaches the window from the button too.
-->
<svelte:window onblur={cancelAll} onpointerup={cancel} onpointercancel={cancel} />

<button
  type="button"
  {...attributes}
  style:touch-action="none"
  data-pressed={fingers.size > 0 || undefined}
  onpointerdown={start}
  onpointerup={end}
  onpointerleave={cancel}
  onclick={key}
>
  {@render children?.()}
</button>
