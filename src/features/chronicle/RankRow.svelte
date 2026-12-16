<script lang="ts">
  import { percent } from '../../core/ranking'
  import type { Standing } from '../../core/standings'
  import type { CardArt } from '../../ui/card-art'
  import CommanderArt from '../../ui/CommanderArt.svelte'

  /**
   * One row of the ranking: place, name, percentage and the record, "7 of 16". Below the line (no place) only the record. A deck has its
   * art and its owner, in blue if it is yours; your own player row has a blue frame and "you". `onOpen` makes it a button: a deck opens
   * its page. A player's row is plain until the player page (step 7c).
   */
  const { row, pictures = null, onOpen }: { row: Standing; pictures?: CardArt[] | null; onOpen?: () => void } = $props()
</script>

{#snippet inside()}
  <i>{row.place ?? ''}</i>
  {#if pictures}<span class="art" aria-hidden="true"><CommanderArt {pictures} /></span>{/if}
  <span class="who">
    <b>{row.name}</b>
    {#if row.owner}<small>{row.owner}</small>{:else if row.mine}<small>you</small>{/if}
  </span>
  <span class="pct">{row.place !== null ? `${percent(row.rate)}%` : ''}</span>
  <span class="rec">{row.wins} of {row.games}</span>
{/snippet}

<li>
  {#if onOpen}
    <button type="button" class="rank" class:art-row={pictures} class:me={row.mine} class:few={row.place === null} data-deck={row.id} onclick={onOpen}
      >{@render inside()}</button
    >
  {:else}
    <div class="rank" class:me={row.mine} class:player={!row.deck} class:few={row.place === null} data-player={row.id}>{@render inside()}</div>
  {/if}
</li>

<style>
  li {
    display: block;
  }
  .rank {
    display: grid;
    grid-template-columns: 24px minmax(0, 1fr) 46px 72px;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 56px;
    padding: 8px 14px 8px 10px;
    border: 0;
    border-radius: 14px;
    background: var(--tile);
    color: var(--text);
    text-align: left;
  }
  .rank.art-row {
    grid-template-columns: 24px auto minmax(0, 1fr) 46px 72px;
  }
  .rank.few {
    min-height: 48px;
  }
  button.rank:active {
    background: var(--raised);
  }
  i {
    color: var(--soft);
    font-style: normal;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    text-align: center;
  }
  .art {
    display: block;
    width: 36px;
    height: 36px;
    border-radius: 9px;
    background: #4a4f57;
  }
  .who {
    display: grid;
    min-width: 0;
  }
  b,
  small {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  b {
    font-weight: 600;
  }
  small {
    color: var(--soft);
    font-size: 13px;
  }
  .me small {
    color: var(--portal);
    font-weight: 600;
  }
  .me.player {
    outline: 2px solid var(--portal);
    outline-offset: -2px;
  }
  .pct {
    font-size: 18px;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  .rec {
    color: var(--soft);
    font-size: 14px;
    font-variant-numeric: tabular-nums;
    text-align: right;
    white-space: nowrap;
  }
  @media (max-width: 360px) {
    .rank {
      grid-template-columns: 20px minmax(0, 1fr) 40px 64px;
      gap: 8px;
    }
    .rank.art-row {
      grid-template-columns: 20px auto minmax(0, 1fr) 40px 64px;
    }
  }
</style>
