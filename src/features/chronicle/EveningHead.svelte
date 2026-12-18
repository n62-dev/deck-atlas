<script lang="ts">
  import { ChevronRight, Trophy, Users } from '@lucide/svelte'
  import type { Night } from '../../core/nights'
  import { countOf } from './game-row'
  import { dayOf } from '../../ui/when'

  /**
   * A night's line in Games (Games A of mockups/games-tab.js, Norman, 2026-12-18): the day, "4 games · 4 players" and a chevron, then
   * "Wins tonight" with a chip per winner ("Wren 2") and the draws. A tap opens or closes the night's games.
   */
  let { night, open, onclick }: { night: Night; open: boolean; onclick: () => void } = $props()
</script>

<button type="button" class="night-head" aria-expanded={open} {onclick}>
  <span class="top">
    <b>{dayOf(night.evening)}</b>
    <span class="facts">{countOf(night.games.length, 'game')} · <Users size={15} aria-hidden="true" />{countOf(night.players, 'player')}</span>
    <span class="chevron" aria-hidden="true"><ChevronRight size={20} /></span>
  </span>
  <span class="tally">
    <span class="label"><Trophy size={15} aria-hidden="true" />Wins tonight</span>
    {#each night.wins as { name, wins } (name)}<span class="kit-chip win">{name} <b>{wins}</b></span>{/each}
    {#if night.draws}<span class="kit-chip win">{night.draws === 1 ? 'Draw' : 'Draws'} <b>{night.draws}</b></span>{/if}
  </span>
</button>

<style>
  .night-head {
    display: grid;
    gap: 8px;
    width: 100%;
    min-height: 58px;
    padding: 12px 12px 12px 14px;
    border: 0;
    background: none;
    color: var(--text);
    text-align: left;
    --kit-fill: var(--raised);
  }
  .night-head:active,
  .night-head[aria-expanded='true'] {
    background: var(--raised);
    --kit-fill: var(--tile);
  }
  .top {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .top b {
    font-size: 16px;
    font-weight: 600;
    white-space: nowrap;
  }
  .facts {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 4px;
    margin-left: auto;
    color: var(--soft);
    font-size: 13px;
  }
  /* › closed, ⌄ open (Norman, 2026-12-18). */
  .chevron {
    display: grid;
    color: var(--soft);
  }
  [aria-expanded='true'] .chevron {
    transform: rotate(90deg);
  }
  .tally {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .label {
    display: flex;
    align-items: center;
    gap: 5px;
    margin-right: 2px;
    color: var(--soft);
    font-size: 14px;
    font-weight: 600;
  }
  .label :global(svg) {
    color: var(--strong);
  }
  .win {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .win b {
    color: var(--text);
    font-variant-numeric: tabular-nums;
  }
</style>
