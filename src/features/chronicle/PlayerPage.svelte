<script lang="ts">
  import { ChevronLeft } from '@lucide/svelte'
  import { ordinal } from '../../core/player-page'
  import { percent } from '../../core/ranking'
  import { db, live } from '../../db/database'
  import { readPlayerPage } from '../../db/standings'
  import { deckArt } from '../../ui/deck-art.svelte'
  import RankRow from './RankRow.svelte'

  /**
   * A player's page, over the ranking: the total with the place, a row per table size, their own and borrowed decks, and Against. See
   * "Views" in docs/chronicle-design.md and mockups/chronicle-pages.js. Always all games: the chips don't apply. A deck opens its page in
   * Atlas, an opponent their own page on top of this one.
   */
  const { id, onBack, onDeck, onPlayer }: { id: string; onBack: () => void; onDeck: (id: string) => void; onPlayer: (id: string) => void } =
    $props()

  // undefined until it has been read, null if this phone doesn't have the player.
  const page = live(() => readPlayerPage(db, id))
  const artOf = deckArt(() => ($page ? [...$page.own, ...$page.borrowed].map(row => row.deck!) : []))
</script>

<section class="player-page" aria-label="Player">
  <div class="inner">
    <div class="top">
      <button type="button" class="back" onclick={onBack}><ChevronLeft size={22} aria-hidden="true" />Back</button>
      {#if $page}<h2>{$page.player.name}</h2>{/if}
    </div>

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
            <p class="soft small">games won. A place needs 5 games.</p>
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
        <p class="soft none">No decks of their own.</p>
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
    {/if}
  </div>
</section>

<style>
  .player-page {
    position: absolute;
    inset: 0;
    z-index: 1;
    overflow-y: auto;
    overscroll-behavior: contain;
    scroll-padding-bottom: var(--way-room);
    background: var(--color-bg);
    color: var(--text);
    animation: page-in 0.22s ease-out;
  }
  @keyframes page-in {
    from {
      opacity: 0;
      translate: 0 18px;
    }
  }
  .inner {
    max-width: 620px;
    margin: 0 auto;
    padding: 16px 18px max(24px, var(--way-room));
  }
  .top {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 0 14px -10px;
  }
  .back {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 4px;
    min-height: 48px;
    padding: 0 12px;
    border: 0;
    border-radius: 14px;
    background: none;
    color: var(--portal);
    font-weight: 600;
  }
  h2 {
    min-width: 0;
    margin: 0;
    font-size: 20px;
    font-weight: 700;
    overflow-wrap: anywhere;
  }
  h3 {
    margin: 22px 2px 8px;
    color: var(--soft);
    font-size: 14px;
    font-weight: 600;
  }
  p {
    margin: 0;
  }
  .soft {
    color: var(--soft);
  }
  .small {
    margin-top: 2px;
    font-size: 13px;
  }
  .none {
    padding: 0 2px;
  }
  .card {
    padding: 14px;
    border-radius: 18px;
    background: var(--tile);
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
</style>
