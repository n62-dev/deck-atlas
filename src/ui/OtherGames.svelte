<script lang="ts">
  import type { OtherGames } from '../core/ranking'

  /**
   * "Other games" on a player's and a deck's page: games won per mode the ranking doesn't count, in the look of the page's cards
   * (mockups/archenemy.html). Nothing without such games.
   */
  const { lines }: { lines: OtherGames[] } = $props()
</script>

{#if lines.length}
  <h3>Other games</h3>
  <ul>
    {#each lines as { name, games, wins } (name)}<li><b>{name}</b><span>{wins} of {games}</span></li>{/each}
  </ul>
{/if}

<style>
  h3 {
    margin: 22px 2px 8px;
    color: var(--soft);
    font-size: 14px;
    font-weight: 600;
  }
  ul {
    display: grid;
    gap: 1px;
    margin: 0;
    padding: 0;
    border-radius: 14px;
    background: var(--line);
    overflow: hidden;
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 48px;
    padding: 6px 14px;
    background: var(--tile);
  }
  b {
    min-width: 0;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  span {
    flex: none;
    color: var(--soft);
    font-size: 14px;
    font-variant-numeric: tabular-nums;
  }
</style>
