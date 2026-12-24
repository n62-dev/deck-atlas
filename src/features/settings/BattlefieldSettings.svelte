<script lang="ts">
  import { COMMANDER_DAMAGE_WORDS, GAME_TYPES, hasBalance, MODES } from '../../core/game-types'
  import { PLANE_SETS } from '../../core/planes'
  import { damageOf, isStartingLife, lifeOf, MAX_STARTING_LIFE, type Preferences } from '../../core/preferences'
  import Help from '../../ui/Help.svelte'
  import BalanceTables from './BalanceTables.svelte'
  import Choice from './Choice.svelte'
  import PageRow from './PageRow.svelte'
  import Switch from './Switch.svelte'

  interface Props {
    prefs: Preferences
    onChange: (change: Partial<Preferences>) => void
    /** To the list of modes, a page of its own: it has to fit any number of them (et-20). */
    onOpenTypes: () => void
    /** To Planechase's page: its sets and what this phone keeps of its cards (et-29). */
    onOpenPlanechase: () => void
  }

  const { prefs, onChange, onOpenTypes, onOpenPlanechase }: Props = $props()
  const planeSets = $derived(PLANE_SETS.filter(({ set }) => prefs.planeSets.includes(set)))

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

<ul>
  <PageRow label="Type of game" value={MODES[type].label} onOpen={onOpenTypes} />
</ul>

{#if MODES[type].counts.length > 1}
  <Choice
    label="Players"
    options={MODES[type].counts.map(count => ({ value: count, label: String(count) }))}
    value={prefs.players}
    onChange={players => onChange({ players })}
  />
{/if}

<div class="row settings-row">
  <label for="starting-life">Starting life</label>
  <input
    id="starting-life"
    class="kit-field short"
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

<Switch
  label="Turn order balance ({withBalance.map(type => MODES[type].label).join(', ')})"
  checked={prefs.turnOrderBalance}
  onChange={turnOrderBalance => onChange({ turnOrderBalance })}
>
  {#snippet help()}
    <Help label="How turn order balance works"><BalanceTables types={withBalance} /></Help>
  {/snippet}
</Switch>
<Switch label="Roll turn order" checked={prefs.rollTurnOrder} onChange={rollTurnOrder => onChange({ rollTurnOrder })} />
<Switch label="Roll turn direction" checked={prefs.rollTurnDirection} onChange={rollTurnDirection => onChange({ rollTurnDirection })} />
<Switch label="Start on the last table" checked={prefs.openLastTable} onChange={openLastTable => onChange({ openLastTable })} />
<Switch label="Warning colours" checked={prefs.warnings} onChange={warnings => onChange({ warnings })} />
<Switch label="Border on active player" checked={prefs.turnBorder} onChange={turnBorder => onChange({ turnBorder })} />
<Switch label="Game timer" checked={prefs.timer} onChange={timer => onChange({ timer })} />
<ul>
  <PageRow label="Planechase" value={planeSets.length === 1 ? planeSets[0].short : planeSets.length === 0 ? 'No sets' : `${planeSets.length} sets`} onOpen={onOpenPlanechase} />
</ul>

<style>
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }

  /* The kit's short field, 5rem drawn, its border's 8 px added. */
  input {
    width: calc(5rem + 8px);
    padding: 0 0.5rem;
  }
</style>
