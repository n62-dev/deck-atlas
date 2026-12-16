<script lang="ts">
  import type { Snippet } from 'svelte'
  import { closeOnBack } from './close-on-back'

  interface Props {
    onClose: () => void
    children: Snippet
  }

  const { onClose, children }: Props = $props()

  $effect(() => closeOnBack(() => onClose()))

  /**
   * Fingers that went down beside the window. Lifting one of them there closes it; a finger that went down on the window and slid off beside it
   * doesn't. On lifting, not on the browser's click, which goes missing while another finger is down (as on the table's buttons).
   */
  const beside = new Set<number>()
  function lifted(event: PointerEvent) {
    if (!beside.delete(event.pointerId) || event.target !== event.currentTarget) return
    // The click that follows would land on whatever lies under the window once it is gone: that tap only closes the window.
    const swallow = (click: MouseEvent) => {
      click.stopPropagation()
      click.preventDefault()
    }
    addEventListener('click', swallow, { capture: true, once: true })
    setTimeout(() => removeEventListener('click', swallow, { capture: true }), 400)
    onClose()
  }
</script>

<!-- Everything that opens on top of a screen. Closes on a tap beside it, Escape and Android's back button. -->
<svelte:window onkeydown={event => event.key === 'Escape' && onClose()} />

<div
  class="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
  onpointerdown={event => event.target === event.currentTarget && beside.add(event.pointerId)}
  onpointerup={lifted}
  onpointercancel={event => beside.delete(event.pointerId)}
  role="presentation"
>
  {@render children()}
</div>
