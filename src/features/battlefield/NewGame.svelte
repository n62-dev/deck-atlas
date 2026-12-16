<script lang="ts">
  import { balanceFor, canHave, GAME_TYPES, hasBalance, MODES, PLAYER_COUNTS } from '../../core/game-types'
  import type { Preferences } from '../../core/preferences'
  import { balanceWords } from '../../core/turn-order'
  import { resize, retype, type Setup } from './start'

  /**
   * The window for a new game, on top of the atlas (mockups/choose-game.js): the type of game, the number of players and turn order balance.
   * Each choice changes the start screen's table at once; the device above shows a light for every seat.
   */
  interface Props {
    setup: Setup
    prefs: Preferences
    onSetup: (setup: Setup) => void
    onPrefs: (change: Partial<Preferences>) => void
    onBack: () => void
    onTable: () => void
  }

  const { setup, prefs, onSetup, onPrefs, onBack, onTable }: Props = $props()

  const count = $derived(setup.seats.length)
  const row = $derived(balanceFor(setup.type, count, true))
  const withBalance = GAME_TYPES.filter(hasBalance).map(type => MODES[type].label).join(', ')
</script>

<div class="new-game" role="dialog" aria-label="New game">
  <h2>New game</h2>
  <div class="modes" role="group" aria-label="Type of game">
    {#each GAME_TYPES as type (type)}
      <button type="button" aria-pressed={setup.type === type} onclick={() => onSetup(retype(setup, type, prefs))}>{MODES[type].label}</button>
    {/each}
  </div>
  <h3>Players</h3>
  <div class="counts" role="group" aria-label="Number of players">
    {#each PLAYER_COUNTS as n (n)}
      <button type="button" aria-pressed={n === count} disabled={!canHave(setup.type, n)} onclick={() => onSetup(resize(setup, n, prefs))}>{n}</button>
    {/each}
  </div>
  <button
    type="button"
    class="check"
    role="switch"
    aria-checked={prefs.turnOrderBalance}
    disabled={!hasBalance(setup.type)}
    onclick={() => onPrefs({ turnOrderBalance: !prefs.turnOrderBalance })}
  >
    <i aria-hidden="true"></i><span>Turn order balance<small>{row ? `House rule: ${balanceWords(row)}` : `House rule for ${withBalance}`}</small></span>
  </button>
  <div class="row">
    <button type="button" class="back" onclick={onBack}>Back</button>
    <button type="button" class="go" onclick={onTable}>To the table</button>
  </div>
</div>

<style>
  .new-game {
    position: fixed;
    z-index: 50;
    left: 10px;
    right: 10px;
    bottom: calc(env(safe-area-inset-bottom) + 10px);
    max-width: 460px;
    margin: 0 auto;
    padding: 16px;
    border-radius: 24px;
    background: var(--tile);
    color: var(--text);
    animation: rise 0.5s var(--spring);
  }
  @keyframes rise {
    from {
      translate: 0 60px;
      opacity: 0;
    }
  }
  h2 {
    margin: 0 0 12px;
    font-size: 20px;
    font-weight: 700;
  }
  h3 {
    margin: 14px 2px 7px;
    font-size: 14px;
    font-weight: 600;
    color: var(--soft);
  }
  button {
    border: 0;
    color: inherit;
    touch-action: manipulation;
  }
  button:focus-visible {
    outline: 2px solid var(--portal);
    outline-offset: 2px;
  }
  .modes,
  .counts {
    display: grid;
    gap: 6px;
  }
  .modes {
    grid-template-columns: 1fr 0.62fr 1.35fr;
  }
  .counts {
    grid-template-columns: repeat(5, 1fr);
  }
  :is(.modes, .counts, .row) button {
    min-height: 50px;
    padding: 6px;
    border-radius: 14px;
    background: var(--raised);
    font-size: 15px;
    font-weight: 600;
    text-align: center;
  }
  .counts button {
    font-size: 18px;
    font-weight: 700;
  }
  :is(.modes, .counts) button[aria-pressed='true'] {
    background: var(--strong);
    color: var(--on-strong);
  }
  .counts button:disabled {
    opacity: 0.25;
  }

  .check {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-height: 56px;
    margin: 8px 0;
    padding: 0 4px;
    background: none;
    text-align: left;
    font-size: 15px;
    font-weight: 600;
    transition: opacity 0.2s;
  }
  .check small {
    display: block;
    font-size: 12px;
    font-weight: 400;
    color: var(--soft);
  }
  .check:disabled {
    opacity: 0.35;
  }
  .check i {
    position: relative;
    flex: none;
    width: 46px;
    height: 27px;
    border-radius: 99px;
    background: var(--raised);
    transition: background 0.2s;
  }
  .check i::after {
    content: '';
    position: absolute;
    left: 3px;
    top: 3px;
    width: 21px;
    height: 21px;
    border-radius: 50%;
    background: #dbe2e8;
    transition: translate 0.25s var(--spring);
  }
  .check[aria-checked='true']:not(:disabled) i {
    background: #3f9dc2;
  }
  .check[aria-checked='true'] i::after {
    translate: 19px 0;
  }

  .row {
    display: grid;
    grid-template-columns: 0.5fr 1fr;
    gap: 8px;
  }
  .row .go {
    min-height: 54px;
    background: var(--strong);
    color: var(--on-strong);
    font-size: 17px;
    font-weight: 800;
  }
  @media (max-height: 700px) {
    .check small {
      display: none;
    }
  }
</style>
