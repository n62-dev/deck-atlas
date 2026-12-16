<script lang="ts">
  import type { Snippet } from 'svelte'
  import { closeOnBack } from './close-on-back'

  interface Props {
    onClose: () => void
    children: Snippet
  }

  const { onClose, children }: Props = $props()

  $effect(() => closeOnBack(() => onClose()))

  // A finger that went down on the window and slid off beside it ends in a click on the backdrop: that is no tap beside it.
  let pressedBeside = false
</script>

<!-- Everything that opens on top of a screen. Closes on a tap beside it, Escape and Android's back button. -->
<svelte:window onkeydown={event => event.key === 'Escape' && onClose()} />

<div
  class="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
  onpointerdown={event => (pressedBeside = event.target === event.currentTarget)}
  onclick={event => {
    if (event.target === event.currentTarget && pressedBeside) onClose()
  }}
  role="presentation"
>
  {@render children()}
</div>
