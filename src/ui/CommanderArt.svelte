<script lang="ts">
  import { deckName } from '../core/deck-names'
  import type { DeckRecord } from '../core/records'
  import { ARCHETYPES } from '../core/styles'
  import type { CardArt } from './card-art'

  /**
   * A deck's commander art in Atlas and Chronicle, filling the place its parent gives it: the picture, two partners side by side, half each.
   * Until a picture is there (offline, never looked up, or a picture that can't load, which is tried again when the phone comes back online)
   * a `deck` shows its style colours softly, as its style bar does, with its first letter; without a style, on the parent's plain grey
   * (et-34). `missing` tells the parent that no picture can show, so a deck's page can leave its banner out.
   */
  let { pictures, deck, missing = $bindable(false) }: {
    pictures: CardArt[]
    deck?: Pick<DeckRecord, 'label' | 'commander' | 'mix'>
    missing?: boolean
  } = $props()

  let loaded = $state<string[]>([])
  let failed = $state<string[]>([])
  $effect(() => {
    missing = pictures.every(picture => failed.includes(picture.url))
  })

  /** Each style's colour in the middle of its share of the bar, toned down towards the tile's grey so that the letter reads. */
  const colours = $derived.by(() => {
    const mix = deck?.mix
    if (!mix) return undefined
    const shares = ARCHETYPES.filter(archetype => mix[archetype] > 0)
    const total = shares.reduce((sum, archetype) => sum + mix[archetype], 0)
    if (!total) return undefined
    let start = 0
    const stops = shares.map(archetype => {
      const middle = start + mix[archetype] / 2
      start += mix[archetype]
      return `color-mix(in srgb, var(--${archetype}) 55%, var(--tile)) ${Math.round((middle / total) * 100)}%`
    })
    return stops.length > 1 ? `linear-gradient(135deg, ${stops.join(', ')})` : `linear-gradient(${stops[0]}, ${stops[0]})`
  })
  const letter = $derived(deck ? ([...deckName(deck).trim()][0] ?? '').toUpperCase() : '')
</script>

<svelte:window ononline={() => (failed = [])} />

<span class="commander-art" style:background-image={colours}>
  {#if letter}<span class="letter">{letter}</span>{/if}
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
    position: relative;
    display: flex;
    width: 100%;
    height: 100%;
    overflow: hidden;
    border-radius: inherit;
    container-type: size;
  }
  /* The deck's first letter, in the middle, as large as the square allows; the picture covers it once it has loaded. */
  .letter {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    color: var(--text);
    font-size: 46cqmin;
    font-weight: 700;
    line-height: 1;
    text-shadow: 0 1px 2px rgb(0 0 0 / 0.35);
  }
  /* The picture catches no touches, so a long press never offers to save it and the row underneath gets every tap. */
  img {
    position: relative;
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
