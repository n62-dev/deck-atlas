<script lang="ts">
  import type { PlaneCard } from '../../core/planes'
  import { pictureOf } from '../../ui/plane-pictures'
  import { planeCards } from '../../ui/planes.svelte'
  import TapButton from './TapButton.svelte'

  /**
   * "Read the card": the card's picture from Scryfall, filling the window, which keeps its size (Norman, 2026-12-17). Scryfall keeps it
   * sideways; it is turned to read as a landscape card, which doesn't distort it. A tap anywhere here goes back to the text.
   */
  const { card, onBack }: { card: PlaneCard; onBack: () => void } = $props()

  let src = $state<string | null>(null)
  let missing = $state(false)
  $effect(() => {
    let current = true
    let made: string | null = null
    src = null
    missing = false
    void pictureOf(card.image).then(url => {
      if (url?.startsWith('blob:')) made = url
      if (!current) return url && made && URL.revokeObjectURL(made)
      src = url
      missing = url === null
      if (url) planeCards.counted(card.image)
    })
    return () => {
      current = false
      if (made) URL.revokeObjectURL(made)
    }
  })
</script>

<TapButton class="picture" aria-label="Back to the text" onTap={onBack}>
  {#if src}
    <span class="fit"><img {src} alt={card.name} draggable="false" /></span>
  {:else if missing}
    <span class="no-picture">The picture isn’t on this phone. It is kept once shown online, or for all cards with Download planes in Settings.</span>
  {/if}
</TapButton>
