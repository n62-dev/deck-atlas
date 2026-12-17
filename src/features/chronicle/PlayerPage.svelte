<script lang="ts">
  import { ordinal } from '../../core/player-page'
  import { percent } from '../../core/ranking'
  import { db, live } from '../../db/database'
  import { readPlayerPage } from '../../db/standings'
  import { deckArt } from '../../ui/deck-art.svelte'
  import Page from './Page.svelte'
  import RankRow from './RankRow.svelte'

  /**
   * A player's page, over the ranking: the total with the place, a row per table size, their own and borrowed decks, and Against. See
   * "Views" in docs/chronicle-design.md and mockups/chronicle-pages.js. Always all games: the chips don't apply. A deck opens its page in
   * Atlas, an opponent their own page on top of this one. At the end "Merge with another player" (et-30).
   */
  const { id, onBack, onDeck, onPlayer, onMerge }: {
    id: string
    onBack: () => void
    onDeck: (id: string) => void
    onPlayer: (id: string) => void
    onMerge: (id: string) => void
  } = $props()

  // undefined until it has been read, null if this phone doesn't have the player.
  const page = live(() => readPlayerPage(db, id))
  const artOf = deckArt(() => ($page ? [...$page.own, ...$page.borrowed].map(row => row.deck!) : []))
</script>

<Page label="Player" title={$page?.player.name ?? ''} {onBack}>
  {#if $page === null}
    <p class="soft">This player isn’t on this phone.</p>
  {:else if $page}
    {@const { player, total, sizes, own, borrowed, against } = $page}
    <div class="card total">
      {#if !total}
        <p class="soft">No games yet.</p>
      {:else if total.place !== null}
        <div>
          <p class="big">{percent(total.rate)}%</p>
          <p class="soft small">at a table of 4 · {total.wins} of {total.games} games</p>
        </div>
        <p class="place">{ordinal(total.place)}<small>place</small></p>
      {:else}
        <div>
          <p class="big">{total.wins} of {total.games}</p>
          <p class="soft small">won · a place needs 5 games</p>
        </div>
      {/if}
    </div>

    {#if sizes.length}
      <h3>Table size</h3>
      <ul class="rows">
        {#each sizes as row (row.id)}<RankRow {row} ranked={false} />{/each}
      </ul>
    {/if}

    <h3>Own decks</h3>
    {#if own.length}
      <ul class="rows">
        {#each own as row (row.id)}
          <RankRow {row} ranked={false} pictures={artOf(row.deck!)} onOpen={() => onDeck(row.id)} />
        {/each}
      </ul>
    {:else}
      <p class="soft none">None</p>
    {/if}

    {#if borrowed.length}
      <h3>Borrowed decks</h3>
      <ul class="rows">
        {#each borrowed as row (row.id)}
          <RankRow row={{ ...row, owner: `${row.owner}’s` }} ranked={false} pictures={artOf(row.deck!)} onOpen={() => onDeck(row.id)} />
        {/each}
      </ul>
    {/if}

    {#if against.length}
      <h3>Against</h3>
      <div class="against">
        <div class="vs head"><span></span><span>games</span><span>{player.name}</span><span>they</span></div>
        {#each against as opponent (opponent.id)}
          <button type="button" class="vs" data-player={opponent.id} onclick={() => onPlayer(opponent.id)}>
            <b>{opponent.name}</b><span>{opponent.games}</span><span>{opponent.wins}</span><span>{opponent.theirs}</span>
          </button>
        {/each}
      </div>
    {/if}
    <button type="button" class="merge" onclick={() => onMerge(player.id)}>Merge with another player</button>
    <p class="soft small merge-note">If {player.name} was added twice.</p>
  {/if}
</Page>

<style>
  /* Rare and final: quiet, at the end (et-30). */
  .merge {
    width: 100%;
    min-height: 48px;
    margin-top: 28px;
    border: 0;
    border-radius: 14px;
    background: var(--raised);
    color: var(--text);
    font-size: 15px;
    font-weight: 600;
  }
  .merge-note {
    margin: 6px 2px 0;
  }
  .small {
    margin-top: 2px;
    font-size: 13px;
  }
  .none {
    padding: 0 2px;
  }
  .total {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .big {
    font-size: 38px;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }
  .place {
    font-size: 24px;
    font-weight: 800;
    text-align: right;
  }
  .place small {
    display: block;
    color: var(--soft);
    font-size: 13px;
    font-weight: 400;
  }
  .rows {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .against {
    display: grid;
    gap: 1px;
    border-radius: 14px;
    background: var(--line);
    overflow: hidden;
  }
  .vs {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 54px 64px 48px;
    align-items: center;
    gap: 8px;
    min-height: 48px;
    padding: 0 14px;
    border: 0;
    background: var(--tile);
    color: var(--text);
    font-variant-numeric: tabular-nums;
    text-align: left;
  }
  button.vs:active {
    background: var(--raised);
  }
  .vs b {
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .vs span {
    text-align: right;
  }
  .vs span + span + span {
    font-weight: 700;
  }
  .vs.head {
    min-height: 36px;
    color: var(--soft);
    font-size: 13px;
  }
  .vs.head span {
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* Narrower than 300 px (Chrome's zoom, et-17) the name stands above the numbers, which share the width. */
  @media (max-width: 300px) {
    .vs {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      padding: 6px 14px;
    }
    .vs b {
      grid-column: 1 / -1;
      overflow-wrap: break-word;
      white-space: normal;
    }
    .vs.head span:first-child {
      display: none;
    }
  }
</style>
