<script lang="ts">
  import { percent } from '../../core/ranking'
  import type { Standing } from '../../core/standings'
  import type { CardArt } from '../../ui/card-art'
  import CommanderArt from '../../ui/CommanderArt.svelte'

  /**
   * One row of the ranking: place, name, percentage and the record, "7 of 16". In "Other" (no place yet) only the record, and a small soft dot
   * in the place column, so that the pictures line up with the ranked rows' (Norman, after et-42; et-44; the dot fb-7). A deck has
   * its art and its owner, in blue if it is yours; your own player row has a blue frame. `onOpen` makes it a button that opens the page of
   * the deck or the player. On a player's page the rows have no place column (`ranked` false), and a deck without games says so; one with
   * only other games than Free-for-all has a dash.
   */
  const {
    row,
    pictures = null,
    ranked = true,
    onOpen,
  }: { row: Standing; pictures?: CardArt[] | null; ranked?: boolean; onOpen?: () => void } = $props()
  const player = $derived(ranked && !row.deck)

</script>

{#snippet inside()}
  {#if ranked}<i>{#if row.place === null}<span class="dot" role="img" aria-label="no place yet"></span>{:else}{row.place}{/if}</i>{/if}
  {#if pictures}<span class="art" aria-hidden="true"><CommanderArt {pictures} deck={row.deck ?? undefined} /></span>{/if}
  <span class="who">
    <b>{row.name}</b>
    {#if row.owner}<small>{row.owner}</small>{/if}
  </span>
  <span class="pct">{row.place !== null ? `${percent(row.rate)}%` : ''}</span>
  <span class="rec">{row.games ? `${row.wins} of ${row.games}` : row.other ? '–' : 'No games'}</span>
{/snippet}

<li>
  {#if onOpen}
    <button
      type="button"
      class="rank"
      class:art-row={pictures}
      class:unranked={!ranked}
      class:me={row.mine}
      class:player
      class:few={ranked && row.place === null}
      data-deck={row.deck ? row.id : undefined}
      data-player={player ? row.id : undefined}
      onclick={onOpen}>{@render inside()}</button
    >
  {:else}
    <div class="rank" class:unranked={!ranked} class:me={row.mine} class:player class:few={ranked && row.place === null} data-player={player ? row.id : undefined}>
      {@render inside()}
    </div>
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
  .rank.unranked {
    grid-template-columns: minmax(0, 1fr) 46px 72px;
    padding-left: 14px;
  }
  .rank.unranked.art-row {
    grid-template-columns: auto minmax(0, 1fr) 46px 72px;
    padding-left: 10px;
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
  /* "Other": a dot where the place stands, a place not yet earned (Norman, fb-7). */
  .dot {
    display: block;
    width: 6px;
    height: 6px;
    margin: 0 auto;
    border-radius: 50%;
    background: var(--soft);
    opacity: 0.6;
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
  /* A long name ("Thrasios + Tymna") takes a second line before it is cut (P11, et-39). */
  b {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    font-weight: 600;
    overflow-wrap: anywhere;
    white-space: normal;
  }
  small {
    color: var(--soft);
    font-size: 13px;
  }
  .me small {
    color: var(--strong);
    font-weight: 600;
  }
  .me.player {
    outline: 2px solid var(--strong);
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
    .rank.unranked {
      grid-template-columns: minmax(0, 1fr) 40px 64px;
    }
    .rank.unranked.art-row {
      grid-template-columns: auto minmax(0, 1fr) 40px 64px;
    }
  }
  /* Narrower still (Chrome's zoom at 200 %, et-13), the record goes under the percentage, so that the name keeps its room. */
  @media (max-width: 300px) {
    .rank {
      grid-template-columns: 20px minmax(0, 1fr) auto;
    }
    .rank.art-row {
      grid-template-columns: 20px auto minmax(0, 1fr) auto;
    }
    .rank.unranked {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .rank.unranked.art-row {
      grid-template-columns: auto minmax(0, 1fr) auto;
    }
    .rank > :global(*) {
      grid-row: 1 / 3;
    }
    .rank > .pct,
    .rank > .rec {
      grid-column: -2;
      grid-row: auto;
    }
    /* A deck's row has the art too, which leaves the name no room beside it (et-17): percentage and record stand beside the art, and the
       name and owner under them, wrapped instead of cut. */
    .rank.art-row {
      grid-template-columns: 20px 36px minmax(0, 1fr) auto;
    }
    .rank.unranked.art-row {
      grid-template-columns: 36px minmax(0, 1fr) auto;
    }
    .rank.art-row > :global(*) {
      grid-row: 1;
    }
    .rank.art-row > .pct {
      grid-column: -3;
    }
    .rank.art-row > .rec {
      grid-column: -2;
    }
    .rank.art-row > .who {
      grid-row: 2;
      grid-column: 2 / -1;
    }
    .rank.unranked.art-row > .who {
      grid-column: 1 / -1;
    }
    .art-row b,
    .art-row small {
      display: block;
      overflow-wrap: break-word;
      white-space: normal;
    }
  }
</style>
