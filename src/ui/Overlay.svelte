<script lang="ts">
  import type { Snippet } from 'svelte'
  import { closeOnBack } from './close-on-back'

  interface Props {
    onClose: () => void
    children: Snippet
  }

  const { onClose, children }: Props = $props()

  $effect(() => closeOnBack(() => onClose()))
</script>

<!-- Everything that opens on top of a screen. Closes on a tap beside it, Escape and Android's back button. -->
<svelte:window onkeydown={event => event.key === 'Escape' && onClose()} />

<div
  class="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
  onclick={event => {
    if (event.target === event.currentTarget) onClose()
  }}
  role="presentation"
>
  {@render children()}
</div>
