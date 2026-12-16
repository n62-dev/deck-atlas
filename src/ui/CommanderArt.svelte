<script lang="ts">
  import type { CardArt } from './card-art'

  /**
   * A deck's commander art in Atlas, filling the place its parent gives it: the picture, two partners side by side, half each. Until a
   * picture is there the parent's plain grey shows: offline, never looked up, or a picture that can't load, which is tried again when the
   * phone comes back online.
   */
  const { pictures }: { pictures: CardArt[] } = $props()

  let loaded = $state<string[]>([])
  let failed = $state<string[]>([])
</script>

<svelte:window ononline={() => (failed = [])} />

<span class="commander-art">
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
