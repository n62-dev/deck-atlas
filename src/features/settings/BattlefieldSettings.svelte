<script lang="ts">
  import { START_TYPES, TYPES } from '../../core/game-types'
  import { isStartingLife, MAX_STARTING_LIFE, type Preferences } from '../../core/preferences'
  import Switch from './Switch.svelte'

  interface Props {
    prefs: Preferences
    onChange: (change: Partial<Preferences>) => void
  }

  const { prefs, onChange }: Props = $props()

  // What is typed, until it is a life total that can be kept; null when the saved one is shown.
  let typed = $state<string | null>(null)
  function typeLife(text: string) {
    typed = text
    const life = Number(text)
    if (text.trim() !== '' && isStartingLife(life)) onChange({ startingLife: life })
  }
</script>

<h2>Battlefield</h2>

<div class="row">
  <label for="starting-life">Starting life</label>
  <input
    id="starting-life"
    type="number"
    inputmode="numeric"
    min="1"
    max={MAX_STARTING_LIFE}
    value={typed ?? prefs.startingLife}
    oninput={event => typeLife(event.currentTarget.value)}
    onblur={() => (typed = null)}
  />
</div>

<div class="row" role="group" aria-label="Type of game">
  <span>Type of game</span>
  <div class="counts">
    {#each START_TYPES as type (type)}
      <button type="button" class="type" aria-pressed={prefs.gameType === type} onclick={() => onChange({ gameType: type })}>{TYPES[type].label}</button>
    {/each}
  </div>
</div>

{#if TYPES[prefs.gameType].counts.length > 1}
  <div class="row" role="group" aria-label="Players">
    <span>Players</span>
    <div class="counts">
      {#each TYPES[prefs.gameType].counts as count (count)}
        <button type="button" aria-pressed={prefs.players === count} onclick={() => onChange({ players: count })}>{count}</button>
      {/each}
    </div>
  </div>
{/if}

<Switch label="Turn order balance (Free-for-all)" checked={prefs.turnOrderBalance} onChange={turnOrderBalance => onChange({ turnOrderBalance })} />
<Switch label="Start on the last table" checked={prefs.openLastTable} onChange={openLastTable => onChange({ openLastTable })} />
<Switch label="Warning colours" checked={prefs.warnings} onChange={warnings => onChange({ warnings })} />
<Switch label="Game timer" checked={prefs.timer} onChange={timer => onChange({ timer })} />

<style>
  .row {
    display: flex;
    min-height: 3rem;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    border-bottom: 1px solid rgb(255 255 255 / 0.08);
    font-size: 0.875rem;
    color: white;
  }

  input {
    width: 5rem;
    min-height: 2.25rem;
    padding: 0 0.5rem;
    border: 1px solid rgb(255 255 255 / 0.15);
    border-radius: 0.5rem;
    background: var(--color-surface);
    color: white;
    text-align: center;
    /* Below 16 pixels iPhones zoom in on the field. */
    font-size: 1rem;
  }

  .counts {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 0.5rem;
  }

  .counts button {
    min-width: 2.75rem;
    min-height: 2.25rem;
    border: 1px solid rgb(255 255 255 / 0.15);
    border-radius: 0.5rem;
    background: none;
    color: white;
    font-weight: 600;
  }

  .counts .type {
    padding: 0 0.75rem;
  }

  .counts button[aria-pressed='true'] {
    border-color: var(--color-accent);
    background: var(--color-accent);
    color: black;
  }
</style>
