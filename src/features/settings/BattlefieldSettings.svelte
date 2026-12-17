<script lang="ts">
  import { COMMANDER_DAMAGE_WORDS, GAME_TYPES, hasBalance, MODES } from '../../core/game-types'
  import { damageOf, isStartingLife, lifeOf, MAX_STARTING_LIFE, type Preferences } from '../../core/preferences'
  import Help from '../../ui/Help.svelte'
  import BalanceTables from './BalanceTables.svelte'
  import Choice from './Choice.svelte'
  import Switch from './Switch.svelte'

  interface Props {
    prefs: Preferences
    onChange: (change: Partial<Preferences>) => void
  }

  const { prefs, onChange }: Props = $props()

  /** The rows below "Type of game" are about that mode. */
  const type = $derived(prefs.gameType)
  const withBalance = GAME_TYPES.filter(hasBalance)

  // What is typed, until it is a life total that can be kept; null when the saved one is shown.
  let typed = $state<string | null>(null)
  function typeLife(text: string) {
    typed = text
    const life = Number(text)
    if (text.trim() !== '' && isStartingLife(life)) onChange({ lives: { ...prefs.lives, [type]: life } })
  }
</script>

<h2>Battlefield</h2>

<Choice
  label="Type of game"
  options={GAME_TYPES.map(type => ({ value: type, label: MODES[type].label }))}
  value={type}
  onChange={gameType => {
    typed = null
    onChange({ gameType })
  }}
/>

{#if MODES[type].counts.length > 1}
  <Choice
    label="Players"
    options={MODES[type].counts.map(count => ({ value: count, label: String(count) }))}
    value={prefs.players}
    onChange={players => onChange({ players })}
  />
{/if}

<div class="row">
  <label for="starting-life">Starting life</label>
  <input
    id="starting-life"
    type="number"
    inputmode="numeric"
    min="1"
    max={MAX_STARTING_LIFE}
    value={typed ?? lifeOf(prefs, type)}
    oninput={event => typeLife(event.currentTarget.value)}
    onblur={() => (typed = null)}
  />
</div>

{#if MODES[type].commanderDamage.length > 1}
  <Choice
    label="Commander damage"
    options={MODES[type].commanderDamage.map(count => ({ value: count, label: COMMANDER_DAMAGE_WORDS[count] }))}
    value={damageOf(prefs, type)}
    onChange={count => onChange({ commanderDamage: { ...prefs.commanderDamage, [type]: count } })}
  />
{/if}

<div class="balance">
  <Switch
    label="Turn order balance ({withBalance.map(type => MODES[type].label).join(', ')})"
    checked={prefs.turnOrderBalance}
    onChange={turnOrderBalance => onChange({ turnOrderBalance })}
  />
  <Help label="How turn order balance works"><BalanceTables types={withBalance} /></Help>
</div>
<Switch label="Start on the last table" checked={prefs.openLastTable} onChange={openLastTable => onChange({ openLastTable })} />
<Switch label="Warning colours" checked={prefs.warnings} onChange={warnings => onChange({ warnings })} />
<Switch label="Game timer" checked={prefs.timer} onChange={timer => onChange({ timer })} />

<style>
  .balance {
    display: flex;
    align-items: center;
    border-bottom: 1px solid rgb(255 255 255 / 0.08);
  }

  .balance :global(.switch) {
    border-bottom: 0;
  }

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
</style>
