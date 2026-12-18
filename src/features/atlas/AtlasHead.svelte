<script lang="ts">
  /** Atlas's title with the number of decks right of it, smaller and grey (et-40), and "+ Deck" (`onAdd`) at the top right, once there are decks. */
  const { count, onAdd }: { count: number; onAdd: () => void } = $props()
</script>

<div class="head">
  <div class="title">
    <h1>Atlas</h1>
    {#if count}<p class="count">{count} {count === 1 ? 'deck' : 'decks'}</p>{/if}
  </div>
  {#if count}<button type="button" class="kit-button primary add" onclick={onAdd}>+ Deck</button>{/if}
</div>

<style>
  /* "+ Deck" goes under the title where both don't fit side by side (Chrome's zoom, et-17). */
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }
  .add {
    flex: none;
  }
  .title {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 10px;
    margin-bottom: 12px;
  }
  h1 {
    margin: 0;
    font-size: 1.875rem;
    font-weight: 700;
  }
  .count {
    margin: 0;
    color: var(--soft);
    font-size: 14px;
  }
</style>
