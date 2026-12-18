<script lang="ts">
  import { ChevronRight } from '@lucide/svelte'
  import { db, live } from '../../db/database'
  import { readNights } from '../../db/standings'
  import { listOf } from '../../ui/game-words'
  import { dayOf } from './when'

  /**
   * Games in Chronicle's switch: one line per night with its date, the number of games, the wins per player and the draws, and a chevron
   * that turns down when it is open. A tap opens the night's games below it, one at a time, indented and joined to the night by faint "L"
   * lines; a tap on a game opens its page. See "List of games" in docs/chronicle-design.md and mockups/chronicle.js. `open` is the evening
   * of the open night, kept by Chronicle while the app runs.
   */
  let { open = $bindable(null), onGame }: { open?: number | null; onGame: (id: string) => void } = $props()

  const nights = live(() => readNights(db))
  const years = $derived(new Set($nights?.map(night => night.evening.getFullYear())).size > 1)
</script>

<div class="nights">
  {#each $nights ?? [] as night, index (night.evening.getTime())}
    {@const key = night.evening.getTime()}
    {@const year = night.evening.getFullYear()}
    {#if years && (index === 0 || $nights![index - 1].evening.getFullYear() !== year)}<h3>{year}</h3>{/if}
    <div class="night" class:open={open === key}>
      <button type="button" class="night-head" aria-expanded={open === key} onclick={() => (open = open === key ? null : key)}>
        <span class="when"><b>{dayOf(night.evening)}</b><small>{night.games.length} {night.games.length === 1 ? 'game' : 'games'}</small></span>
        <span class="wins">
          {#each night.wins as { name, wins }}<span>{name} <b>{wins}</b></span>{/each}
          {#if night.draws}<span>{night.draws} {night.draws === 1 ? 'draw' : 'draws'}</span>{/if}
        </span>
        <span class="chevron" aria-hidden="true"><ChevronRight size={20} /></span>
      </button>
      {#if open === key}
        <div class="night-games">
          {#each night.games as line (line.id)}
            <button type="button" class="game" data-game={line.id} onclick={() => onGame(line.id)}>
              <span class="what">
                {#if line.winners.length}
                  <b>{listOf(line.winners.map(winner => winner.player))} won</b>
                  <small>{line.winners.map(winner => winner.deck).join(' + ')} · against {listOf(line.others)}</small>
                {:else}
                  <b>Draw</b>
                  <small>{listOf(line.drew)}</small>
                {/if}
              </span>
              <span class="size">{line.teams ? `${line.seats / 2} vs ${line.seats / 2}` : `${line.seats} players`}</span>
            </button>
          {/each}
        </div>
      {/if}
    </div>
  {/each}
</div>

<style>
  .nights {
    display: grid;
    gap: 6px;
  }
  h3 {
    margin: 14px 2px 2px;
    color: var(--soft);
    font-size: 14px;
    font-weight: 600;
  }
  .night-head {
    display: grid;
    grid-template-columns: 96px minmax(0, 1fr) auto;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 58px;
    padding: 8px 10px 8px 14px;
    border: 0;
    border-radius: 14px;
    background: var(--tile);
    color: var(--text);
    text-align: left;
  }
  .night-head:active {
    background: var(--raised);
  }
  .when {
    display: grid;
  }
  .when b {
    font-weight: 600;
  }
  small {
    color: var(--soft);
    font-size: 13px;
  }
  .wins {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 12px;
    min-width: 0;
    color: var(--soft);
    font-size: 14px;
  }
  .wins span {
    overflow-wrap: anywhere;
  }
  .wins b {
    color: var(--text);
    font-variant-numeric: tabular-nums;
  }
  /* › closed, ⌄ open (Norman, 2026-12-18). */
  .chevron {
    display: grid;
    color: var(--soft);
  }
  .open .chevron {
    transform: rotate(90deg);
  }
  /* The open night's games: no box, indented under the night, each joined to it by a faint "L" (Norman, 2026-12-18). The vertical runs
     down from the night's tile, below its date, to the last game's branch. */
  .night-games {
    display: grid;
    margin: 0 0 4px 22px;
  }
  .game {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 56px;
    padding: 8px 14px 8px 24px;
    border: 0;
    border-radius: 12px;
    background: none;
    color: var(--text);
    text-align: left;
  }
  .game::before,
  .game:not(:last-child)::after {
    position: absolute;
    left: 0;
    top: 0;
    border-left: 1px solid var(--line);
    content: '';
    pointer-events: none;
  }
  .game::before {
    width: 14px;
    height: 50%;
    border-bottom: 1px solid var(--line);
    border-bottom-left-radius: 6px;
  }
  .game:not(:last-child)::after {
    bottom: 0;
  }
  .game:active {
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
  .what small {
    overflow-wrap: anywhere;
  }
  .size {
    color: var(--soft);
    font-size: 13px;
    white-space: nowrap;
  }
  @media (max-width: 360px) {
    .night-head {
      grid-template-columns: 84px minmax(0, 1fr) auto;
    }
  }
  /* Narrower still (Chrome's zoom, et-17), who won goes under the night, and the size of the table under the game. The chevron stays at
     the night's right. */
  @media (max-width: 300px) {
    .night-head {
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 4px;
    }
    .night-head > .chevron {
      grid-row: 1 / 3;
      grid-column: 2;
    }
    .game {
      grid-template-columns: minmax(0, 1fr);
      gap: 4px;
    }
  }
</style>
