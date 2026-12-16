<script module lang="ts">
  import { SvelteSet } from 'svelte/reactivity'

  /** The pictures that have loaded on this table, by address: a tile names their artists (Tile.svelte). */
  export const shownArt = new SvelteSet<string>()
</script>

<script lang="ts">
  import type { CardArt } from '../../ui/card-art'

  /**
   * The commander art behind a tile, turned to face its player; two partners side by side, half each. A picture shows once it has loaded, and
   * one that can't load (offline and not in the browser's cache) leaves the tile plain, or the whole tile to the other one.
   */
  const { pictures, side }: { pictures: CardArt[]; side: string } = $props()

  let loaded = $state<string[]>([])
  let failed = $state<string[]>([])
</script>

<div class="art {side}" aria-hidden="true">
  <div class="pictures">
    {#each pictures as picture (picture.url)}
      {#if !failed.includes(picture.url)}
        <img
          src={picture.url}
          alt=""
          class:loaded={loaded.includes(picture.url)}
          onload={() => {
            loaded = [...loaded, picture.url]
            shownArt.add(picture.url)
          }}
          onerror={() => (failed = [...failed, picture.url])}
        />
      {/if}
    {/each}
  </div>
</div>
