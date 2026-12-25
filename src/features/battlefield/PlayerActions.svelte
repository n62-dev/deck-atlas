<script lang="ts">
  import { untrack } from 'svelte'
  import { everyoneLoses, exchangeLife, halvesOf, opponentsOf, partnersFor, proliferate, setLife, usualTargets, withCounters } from '../../core/actions'
  import type { Running } from '../../core/running'
  import { shownLife, teamOf } from '../../core/table'
  import HoldButton from '../../ui/HoldButton.svelte'
  import { lifeText } from './changes'
  import { ICONS } from './icons'
  import type { ActionPage } from './player-window'
  import type { RunningGame } from './running-game.svelte'
  import { drawSeat } from './start'
  import TapButton from './TapButton.svelte'

  /** The player window's Actions, and a page for each that needs a number or a player. What changes numbers closes the window, so that the table shows it. */
  interface Props {
    game: RunningGame
    running: Running
    index: number
    page: ActionPage
    onPage: (page: ActionPage | 'out' | 'win') => void
    onDone: () => void
    onClose: () => void
  }

  const { game, running, index, page, onPage, onDone, onClose }: Props = $props()

  const table = $derived(running.table)
  const seat = $derived(table.seats[index])
  const life = $derived(shownLife(seat))
  const who = $derived(game.teamName(index))
  const nameOf = (other: number) => game.names[other] ?? `Player ${other + 1}`
  const halves = $derived(halvesOf(life))
  const partners = $derived(partnersFor(table, index))
  const opponents = $derived(opponentsOf(table, index))
  const growing = $derived(withCounters(table, index))

  /** The number on the page: the life to set, or what everyone loses. */
  let amount = $state(1)
  const least = $derived(page === 'set' ? 0 : 1)
  const add = (delta: number) => (amount = Math.min(Math.max(amount + delta, least), 9999))
  let chosen = $state<number[]>([])
  const toggle = (other: number) => (chosen = chosen.includes(other) ? chosen.filter(seat => seat !== other) : [...chosen, other])
  /** Who a card picked at random. */
  let drawn = $state<number | null>(null)

  function open(next: ActionPage) {
    amount = next === 'set' ? Math.max(life, 0) : 1
    if (next === 'proliferate') chosen = untrack(() => usualTargets(table, index))
    if (next === 'random') drawn = drawSeat(opponents)
    onPage(next)
  }
  function act(...[changes, words]: Parameters<RunningGame['act']>) {
    game.act(changes, words)
    onClose()
  }
  const become = (to: number) => act(setLife(table, index, to), `${who}: ${lifeText(to)} life.`)
  /** Even life has one half, so nothing is asked. */
  const halve = () => (halves.length > 1 ? open('halve') : become(halves[0]))
</script>

<div class="panel ping">
  {#if page === 'actions'}
    <h3>Actions</h3>
    <div class="counters all">
      <TapButton onTap={() => open('set')}><span class="value"><ICONS.set /></span><small>Set life</small></TapButton>
      <TapButton aria-label="Halve life" disabled={halves.length === 0} onTap={halve}><span class="value"><b>½</b></span><small>Halve life</small></TapButton>
      <TapButton aria-label="Double life" disabled={life === 0} onTap={() => become(life * 2)}><span class="value"><b>×2</b></span><small>Double life</small></TapButton>
      <TapButton disabled={partners.length === 0} onTap={() => open('swap')}><span class="value"><ICONS.swap /></span><small>Swap life</small></TapButton>
      <TapButton onTap={() => open('all')}><span class="value"><ICONS.all /></span><small>All lose</small></TapButton>
      <TapButton disabled={growing.length === 0} onTap={() => open('proliferate')}><span class="value"><ICONS.proliferate /></span><small>Proliferate</small></TapButton>
      <TapButton disabled={opponents.length === 0} aria-label="Random opponent" onTap={() => open('random')}><span class="value"><ICONS.random /></span><small>Random</small></TapButton>
      <TapButton class={seat.cantLose ? 'on' : ''} aria-pressed={seat.cantLose} onTap={() => game.toggleCantLose(index)}><span class="value"><ICONS.cantLose /></span><small>Can't lose</small></TapButton>
      <TapButton class="ko wide" onTap={() => onPage('out')}><span class="value"><ICONS.out /></span><small>K.O.</small></TapButton>
      <TapButton class="win wide" onTap={() => onPage('win')}><span class="value"><ICONS.win /></span><small>{teamOf(table, index).length > 1 ? 'We win' : 'I win'}</small></TapButton>
    </div>
    <TapButton class="pill main" onTap={onDone}>Done</TapButton>
  {:else if page === 'set' || page === 'all'}
    <h3>{page === 'set' ? 'Life becomes' : 'Every player loses'}</h3>
    <div class="row">
      <HoldButton class="step" aria-label="Less" onPress={by => add(-by)}>−</HoldButton>
      <b data-panel-value>{amount}</b>
      <HoldButton class="step" aria-label="More" onPress={add}>+</HoldButton>
    </div>
    <div class="row outs">
      {#if page === 'set'}
        <TapButton class="pill main" onTap={() => become(amount)}>Set</TapButton>
        {#each new Set([1, 10, running.setup.startingLife]) as to (to)}
          <TapButton class="pill" aria-label="Set to {to}" onTap={() => become(to)}>{to}</TapButton>
        {/each}
      {:else}
        <TapButton class="pill main" onTap={() => act(everyoneLoses(table, index, amount), `Every player lost ${amount} life.`)}>All lose {amount}</TapButton>
      {/if}
    </div>
  {:else if page === 'halve'}
    <h3>Half of {life}</h3>
    <div class="row outs">
      {#each halves as left (left)}
        <TapButton class="pill" onTap={() => become(left)}>Lose {life - left}, {left} left</TapButton>
      {/each}
    </div>
  {:else if page === 'swap'}
    <h3>Swap {lifeText(life)} life with</h3>
    <div class="row outs">
      {#each partners as other (other)}
        <TapButton class="pill" onTap={() => act(exchangeLife(table, index, other), `${who} and ${game.teamName(other)} swapped life.`)}>{game.teamName(other)}, {lifeText(shownLife(table.seats[other]))}</TapButton>
      {/each}
    </div>
  {:else if page === 'proliferate'}
    <h3>Proliferate</h3>
    <div class="row outs">
      {#each growing as other (other)}
        <TapButton class={['pill', { on: chosen.includes(other) }]} aria-pressed={chosen.includes(other)} onTap={() => toggle(other)}>{nameOf(other)}</TapButton>
      {/each}
    </div>
    <TapButton class="pill main" disabled={chosen.length === 0} onTap={() => act(proliferate(table, chosen), `Proliferated: ${chosen.map(nameOf).join(', ')}.`)}>+1 each</TapButton>
  {:else}
    <h3>Random opponent</h3>
    <b class="drawn" role="status">{drawn === null ? '' : nameOf(drawn)}</b>
    <div class="row outs">
      <TapButton class="pill" onTap={() => (drawn = drawSeat(opponents))}>Again</TapButton>
      <TapButton class="pill main" onTap={onClose}>Done</TapButton>
    </div>
  {/if}
</div>
