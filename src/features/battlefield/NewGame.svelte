<script lang="ts">
  import { balanceFor, canHave, GAME_TYPES, hasBalance, MODES, PLAYER_COUNTS } from '../../core/game-types'
  import type { Preferences } from '../../core/preferences'
  import { balanceWords } from '../../core/turn-order'
  import Help from '../../ui/Help.svelte'
  import { resize, type Setup } from './start'

  /**
   * The window for a new game, on top of the atlas (mockups/device-family.js): the number of players and turn order balance, above the way
   * back, which is its Back. The types of game are orbs round the device above it (Home.svelte); with the phone sideways the window stands
   * right of the way back and the device left of it. Each choice changes the start screen's table at once; the device shows a light for every
   * seat.
   */
  interface Props {
    setup: Setup
    prefs: Preferences
    onSetup: (setup: Setup) => void
    onPrefs: (change: Partial<Preferences>) => void
    onTable: () => void
    /** Its height, so the device above can keep clear of it. */
    height?: number
  }

  let { setup, prefs, onSetup, onPrefs, onTable, height = $bindable(0) }: Props = $props()

  const count = $derived(setup.seats.length)
  const row = $derived(balanceFor(setup.type, count, true))
  const withBalance = GAME_TYPES.filter(hasBalance).map(type => MODES[type].label).join(', ')
</script>

<div class="new-game" role="dialog" aria-label="New game" bind:clientHeight={height}>
  <h3>Players</h3>
  <div class="counts" role="group" aria-label="Number of players">
    {#each PLAYER_COUNTS as n (n)}
      <button type="button" aria-pressed={n === count} disabled={!canHave(setup.type, n)} onclick={() => onSetup(resize(setup, n, prefs))}>{n}</button>
    {/each}
  </div>
  <div class="balance">
    <button
      type="button"
      class="check"
      role="switch"
      aria-checked={prefs.turnOrderBalance}
      disabled={!hasBalance(setup.type)}
      onclick={() => onPrefs({ turnOrderBalance: !prefs.turnOrderBalance })}
    >
      <i aria-hidden="true"></i><span>Turn order balance<small>{row ? balanceWords(row) : `${withBalance} only`}</small></span>
    </button>
    <Help label="About turn order balance">
      <p>First player draws after turn 1. Later seats get a scry or a mana.</p>
      <p>Details in Settings.</p>
    </Help>
  </div>
  <button type="button" class="go" onclick={onTable}>Enter</button>
</div>

<style>
  /* Above the way back, on the screen itself. */
  .new-game {
    position: fixed;
    z-index: 50;
    left: 10px;
    right: 10px;
    bottom: calc(env(safe-area-inset-bottom) + 58px);
    max-width: 460px;
    margin: 0 auto;
    padding: 0 6px;
    color: var(--text);
    animation: rise 0.5s var(--settle-2);
  }
  @keyframes rise {
    from {
      translate: 0 60px;
      opacity: 0;
    }
  }
  h3 {
    margin: 0 2px 7px;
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
    outline: 2px solid var(--strong);
    outline-offset: 2px;
  }
  .counts {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 6px;
  }
  .counts button {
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
  .counts button[aria-pressed='true'] {
    background: var(--strong);
    color: var(--on-strong);
  }
  .counts button:disabled {
    opacity: 0.25;
  }

  .balance {
    display: flex;
    align-items: center;
    margin: 8px 0;
  }
  .check {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 12px;
    min-height: 56px;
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
    transition: translate 0.25s var(--settle-4);
  }
  .check[aria-checked='true']:not(:disabled) i {
    background: #3f9dc2;
  }
  .check[aria-checked='true'] i::after {
    translate: 19px 0;
  }

  .go {
    width: 100%;
    min-height: 54px;
    border-radius: 14px;
    background: var(--strong);
    color: var(--on-strong);
    font-size: 17px;
    font-weight: 800;
  }
  /* Chrome's zoom at 200 % (OT2-4): too narrow for the title beside the switch. The title and its line go under the switch, across the
     whole row, and "?" stands beside the switch. */
  @media (max-width: 230px) {
    .balance {
      position: relative;
    }
    .check {
      flex-wrap: wrap;
      gap: 4px 0;
      padding: 6px 4px;
    }
    .check span {
      flex-basis: 100%;
    }
    .balance :global(.help) {
      position: absolute;
      top: -3px;
      right: 0;
    }
  }
  /* Sideways (SIDEWAYS in src/ui/fit-map.ts): right of the way back, 56 px clear of the middle, in the middle of the height; the device
     stands left of the way back. */
  @media (orientation: landscape) and (max-height: 560px) {
    .new-game {
      left: calc(50% + 56px);
      right: calc(env(safe-area-inset-right) + 10px);
      top: 0;
      bottom: 0;
      height: fit-content;
      margin: auto;
    }
  }
</style>
