<script lang="ts">
  import type { CardArt } from './card-art'

  /**
   * A deck's commander art in Atlas, filling the place its parent gives it: the picture, two partners side by side, half each, over the
   * commanders' colours in flat stripes as the mockup drew them. Grey while nothing is known (offline, never looked up). A picture that
   * can't load leaves the colours, and is tried again when the phone comes back online.
   */
  const { pictures }: { pictures: CardArt[] } = $props()

  const COLOURS: Record<string, string> = { W: '#e6dfc4', U: '#6aa5dc', B: '#645d6a', R: '#d6705e', G: '#6aab78' }
  const stripes = $derived.by(() => {
    const colours = [...'WUBRG'].filter(colour => pictures.some(picture => picture.colors.includes(colour))).map(colour => COLOURS[colour])
    const step = 100 / colours.length
    return colours.length ? `linear-gradient(115deg, ${colours.map((colour, i) => `${colour} ${i * step}% ${(i + 1) * step}%`).join(', ')})` : undefined
  })

  let loaded = $state<string[]>([])
  let failed = $state<string[]>([])
</script>

<svelte:window ononline={() => (failed = [])} />

<span class="commander-art" style:background={stripes}>
  {#each pictures as picture, i (i)}
    {#if !failed.includes(picture.url)}
      <img
        src={picture.url}
        alt=""
        draggable="false"
        class:loaded={loaded.includes(picture.url)}
        onload={() => (loaded = [...loaded, picture.url])}
        onerror={() => (failed = [...failed, picture.url])}
      />
    {/if}
  {/each}
</span>

<style>
  .commander-art {
    display: flex;
    width: 100%;
    height: 100%;
    overflow: hidden;
    border-radius: inherit;
  }
  /* The picture catches no touches, so a long press never offers to save it and the row underneath gets every tap. */
  img {
    flex: 1 1 0;
    min-width: 0;
    height: 100%;
    object-fit: cover;
    opacity: 0;
    transition: opacity 0.4s;
    pointer-events: none;
  }
  img.loaded {
    opacity: 1;
  }
</style>
