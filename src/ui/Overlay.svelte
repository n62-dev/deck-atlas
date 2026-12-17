<script lang="ts">
  import type { Snippet } from 'svelte'
  import { closeNewest, closeOnBack, isNewest } from './close-on-back'
  import { swallowClick } from './press'

  interface Props {
    onClose: () => void
    /** What Android's back button does, if not close: a step back inside the window. */
    onBack?: () => void
    children: Snippet
  }

  const { onClose, onBack, children }: Props = $props()

  /** What back does here; a new onBack is the one back uses. */
  const back = $derived(onBack ?? (() => onClose()))
  $effect(() => closeOnBack(back))

  /**
   * Escape closes it from every page, if nothing is open on top of it. Kept here, so Chrome doesn't also take it as a back press
   * (back-button.ts).
   */
  function escape(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !isNewest(back)) return
    event.preventDefault()
    onClose()
  }

  /**
   * Fingers that went down beside the window. Lifting one of them there closes it; a finger that went down on the window and slid off beside it
   * doesn't. On lifting, not on the browser's click, which goes missing while another finger is down (as on the table's buttons). With
   * something open on top of it, only that closes, as with back (Norman, 2026-12-17): a "?" panel in a turned player window covers only the
   * window, so a tap beside the window lands here.
   */
  const beside = new Set<number>()
  function lifted(event: PointerEvent) {
    if (!beside.delete(event.pointerId) || event.target !== event.currentTarget) return
    // The click that follows would land on whatever lies under the window once it is gone: that tap only closes the window.
    swallowClick()
    if (isNewest(back)) onClose()
    else closeNewest()
  }
</script>

<!-- Everything that opens on top of a screen. Closes on a tap beside it, Escape and Android's back button. -->
<svelte:window onkeydown={escape} />

<div
  class="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
  onpointerdown={event => event.target === event.currentTarget && beside.add(event.pointerId)}
  onpointerup={lifted}
  onpointercancel={event => beside.delete(event.pointerId)}
  role="presentation"
>
  {@render children()}
</div>
