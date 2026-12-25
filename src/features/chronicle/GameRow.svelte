<script lang="ts">
  import { Clock, Trophy, Users } from '@lucide/svelte'
  import { MODES } from '../../core/game-types'
  import type { DeckRecord } from '../../core/records'
  import type { GameLine } from '../../core/nights'
  import type { CardArt } from '../../ui/card-art'
  import CommanderArt from '../../ui/CommanderArt.svelte'
  import { listOf } from '../../ui/game-words'
  import { countOf, lengthOf, sidesOf } from './game-row'
  import { timeOf } from '../../ui/when'

  /**
   * A game in an open night (Games A of mockups/games-tab.js, Norman, 2026-12-18): the winner's commander art, "Wren won" and "with" the
   * deck, everyone at the table as a chip with their deck's art (the winner blue with a trophy, who drew with "="), Two-Headed Giant as
   * "Wren Tobin vs Isolde Caspian", then the table size (and Star, which has no teams to tell it by) and the turns and minutes where the game kept them. A tap opens the game's page.
   */
  let { line, number, artOf, onclick }: {
    line: GameLine
    number: number
    artOf: (deck: DeckRecord) => CardArt[]
    onclick: () => void
  } = $props()

  const draw = $derived(!line.winners.length)
  const lit = $derived(line.table.filter(seat => (draw ? seat.drew : seat.won)))
</script>

<button type="button" class="game" data-game={line.id} {onclick}>
  <span class="who">
    <span class="art" class:draw aria-hidden="true">
      <CommanderArt pictures={lit.flatMap(seat => (seat.deck ? artOf(seat.deck) : []))} deck={lit[0]?.deck} />
    </span>
    <span class="what">
      {#if draw}
        <b>Draw</b>
        <small>{listOf(line.drew)} were left, nobody won</small>
      {:else}
        <b>{listOf(line.winners.map(winner => winner.player))} won</b>
        <small>with {line.winners.map(winner => winner.deck).join(' + ')}</small>
      {/if}
    </span>
    <span class="nr">Game {number}<br />{timeOf(line.playedAt)}</span>
  </span>
  <span class="seats">
    {#each sidesOf(line.table) as side, index (index)}
      {#if line.teams && index}<span class="vs">vs</span>{/if}
      <span class="side">
        {#each side as seat, place (place)}
          <span class="kit-chip seat" class:chosen={seat.won}>
            <span class="seat-art" aria-hidden="true"><CommanderArt pictures={seat.deck ? artOf(seat.deck) : []} deck={seat.deck} /></span>
            <span class="name">{seat.name}</span>
            {#if seat.won}<Trophy aria-hidden="true" />{/if}
            {#if seat.drew}<b>=</b>{/if}
          </span>
        {/each}
      </span>
    {/each}
  </span>
  <span class="meta">
    <Users size={15} aria-hidden="true" />
    {line.teams ? `${line.teams} · ${line.type}` : `${countOf(line.seats, 'player')}${line.type === MODES.star.label ? ` · ${line.type}` : ''}`}
    {#if line.turns}· {countOf(line.turns, 'turn')}{/if}
    {#if line.minutes}· <Clock size={15} aria-hidden="true" />{lengthOf(line.minutes)}{/if}
  </span>
</button>

<style>
  .game {
    display: grid;
    gap: 8px;
    width: 100%;
    padding: 12px 12px 12px 14px;
    border: 0;
    background: var(--tile);
    color: var(--text);
    text-align: left;
  }
  /* No other colour while pressed: the row turned the chips' grey, they sank into it and came back, a flicker (Norman, 2026-12-19). The
     game's page opens at once. */
  .who {
    display: grid;
    grid-template-columns: 44px minmax(0, 1fr) auto;
    align-items: center;
    gap: 10px;
  }
  .art {
    display: block;
    width: 44px;
    height: 44px;
    border-radius: 14px;
    background: var(--raised);
  }
  .art.draw {
    opacity: 0.55;
  }
  .what {
    display: grid;
    min-width: 0;
  }
  .what b {
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  small,
  .nr,
  .vs,
  .meta {
    color: var(--soft);
    font-size: 13px;
  }
  small {
    overflow-wrap: anywhere;
  }
  .nr {
    text-align: right;
    white-space: nowrap;
  }
  .seats,
  .side,
  .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .meta {
    gap: 4px;
  }
  .side {
    gap: 4px;
  }
  /* Where a chip sits: its deck's art at the start, the trophy or "=" at the end. Its look is the kit's. */
  .seat {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding-left: 6px;
  }
  .seat-art {
    display: block;
    flex: none;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: var(--tile);
  }
</style>
