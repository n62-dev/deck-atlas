<script lang="ts">
  import { ChevronRight } from '@lucide/svelte'
  import type { DeckPage } from '../../core/deck-page'
  import { listOf } from '../../ui/game-words'
  import { dayOf } from '../../ui/when'

  /**
   * "Last games" on a deck's page (fb-9): its most recent games, each a button with the evening's day, who won and the table size, which
   * opens the game's page in Chronicle; under them "All games", which opens Chronicle's Games with the deck chosen. Only for a deck with
   * games. See "Deck page" in docs/atlas-design.md.
   */
  const { lastGames, games, onGame, onAll }: {
    lastGames: DeckPage['lastGames']
    games: number
    onGame: (id: string) => void
    onAll: () => void
  } = $props()

  const thisYear = new Date().getFullYear()
</script>

<h3>Last games</h3>
<div class="card">
  {#each lastGames as line (line.id)}
    <button type="button" class="row" data-game={line.id} onclick={() => onGame(line.id)}>
      <span class="what">
        <b>{line.winners.length ? `${listOf(line.winners.map(winner => winner.player))} won` : 'Draw'}</b>
        <small>{dayOf(line.evening, line.evening.getFullYear() !== thisYear)}</small>
      </span>
      <span class="size">{line.teams ? `${line.seats / 2} vs ${line.seats / 2}` : `${line.seats} players`}</span>
      <ChevronRight aria-hidden="true" size={20} />
    </button>
  {/each}
  <button type="button" class="row all" onclick={onAll}>
    <span class="what"><b>All games</b></span>
    <span class="size">{games}</span>
    <ChevronRight aria-hidden="true" size={20} />
  </button>
</div>

<style>
  h3 {
    margin: 22px 2px 8px;
    color: var(--soft);
    font-size: 14px;
    font-weight: 600;
  }
  .card {
    display: grid;
    padding: 4px 6px;
    border-radius: 18px;
    background: var(--tile);
  }
  /* Each game a row of the card, 56 px to tap, a line between them, as Chronicle's games. */
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 56px;
    padding: 8px 8px 8px 10px;
    border: 0;
    border-radius: 0; /* square, so the line between rows runs straight to its ends (tester, 2026-12-18) */
    background: none;
    color: var(--text);
    text-align: left;
  }
  .row + .row {
    border-top: 1px solid var(--line);
  }
  .row:active {
    background: var(--raised);
  }
  .what {
    display: grid;
    min-width: 0;
  }
  .what b {
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  small {
    color: var(--soft);
    font-size: 13px;
  }
  .size {
    color: var(--soft);
    font-size: 13px;
    white-space: nowrap;
  }
  .row :global(svg) {
    color: var(--soft);
  }
  .all b {
    color: var(--strong);
  }
</style>
