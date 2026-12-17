<script lang="ts">
  import { X, FlipHorizontal2 } from '@lucide/svelte'
  import { turnsOf, type Running } from '../../core/running'
  import { teamOf } from '../../core/table'
  import { bonusOf } from '../../core/turn-order'
  import Overlay from '../../ui/Overlay.svelte'
  import { describe } from './changes'
  import type { RunningGame } from './running-game.svelte'
  import { FACING, type Place, type Side } from './table-layout'
  import TapButton from './TapButton.svelte'

  interface Props {
    game: RunningGame
    running: Running
    places: Place[]
    onClose: () => void
  }

  const { game, running, places, onClose }: Props = $props()

  /** The menu faces the player whose turn it is; the arrows turn it to another side. */
  const sides = $derived<Side[]>([...new Set(places.map(place => place.side))])
  let side = $state<Side>('bottom')
  $effect.pre(() => {
    side = running.table.active === null ? places[0].side : places[running.table.active].side
  })
  const flip = () => (side = sides[(sides.indexOf(side) + 1) % sides.length])

  let page = $state<'menu' | 'start-over' | 'discard' | 'end'>('menu')
  const last = $derived(running.timeline.at(-1))
  const turns = $derived(turnsOf(running))
  const log = $derived(
    running.timeline.map((entry, i) => ({ text: describe(entry, game.names, seat => bonusOf(running.table, seat)), turn: turns[i] })).reverse()
  )
  /** Who could have won: everyone who is still in. */
  const stillIn = $derived(running.table.seats.flatMap((seat, i) => (seat.out ? [] : [i])))
  const who = $derived(running.table.active === null ? '' : game.teamName(running.table.active))
  /** Who could have won as one: a seat, or a team once. */
  const sidesIn = $derived(stillIn.filter(seat => teamOf(running.table, seat)[0] === seat))
</script>

<Overlay {onClose}>
  <div class="menu-box" class:side={side === 'left' || side === 'right'} style:--turn="{FACING[side]}deg" role="dialog" aria-modal="true" aria-label="Menu">
    <div class="head">
      <div><h2>Turn {running.table.turn}</h2><p>{who}</p></div>
      <TapButton class="round" aria-label="Turn to another side" onTap={flip}><FlipHorizontal2 size={20} /></TapButton>
      <TapButton class="round" aria-label="Close" onTap={onClose}><X size={20} /></TapButton>
    </div>

    {#if page === 'menu'}
      <div class="items">
        <TapButton class="item" disabled={!game.canUndo} onTap={() => game.undo()}>
          Undo<small>{last && game.canUndo ? describe(last, game.names, seat => bonusOf(running.table, seat)) : 'Nothing has happened yet'}</small>
        </TapButton>
        <TapButton class="item" onTap={() => (page = 'end')}>End game<small>Say who won, or that it is a draw</small></TapButton>
        <TapButton class="item" onTap={() => (page = 'start-over')}>Start over<small>Same players, nothing is saved</small></TapButton>
        <TapButton class="item" onTap={() => (page = 'discard')}>Discard game<small>Back to the start screen without saving</small></TapButton>
      </div>
      <div class="log">
        <h3>Latest changes</h3>
        {#if log.length === 0}
          <p>Nothing yet</p>
        {/if}
        {#each log as item, i (log.length - i)}
          {#if i === 0 || log[i - 1].turn !== item.turn}<h3>{item.turn === 0 ? 'Before the first turn' : `Turn ${item.turn}`}</h3>{/if}
          <p>{item.text}</p>
        {/each}
      </div>
    {:else if page === 'end'}
      <div class="ask-panel">
        <h2>Who won?</h2>
        <p>The game ends for everyone. You can still change the result on the next screen.</p>
        <div class="row">
          {#each sidesIn as seat (seat)}
            <TapButton onTap={() => { game.endGame(teamOf(running.table, seat).filter(mate => stillIn.includes(mate))); onClose() }}>{game.teamName(seat)}</TapButton>
          {/each}
        </div>
        <div class="row">
          <TapButton onTap={() => (page = 'menu')}>Keep playing</TapButton>
          {#if sidesIn.length > 1}
            <TapButton onTap={() => { game.endGame(stillIn); onClose() }}>Draw for everyone still in</TapButton>
          {/if}
        </div>
      </div>
    {:else}
      <div class="ask-panel">
        <h2>{page === 'start-over' ? 'Start over?' : 'Discard this game?'}</h2>
        <p>
          {page === 'start-over'
            ? 'Same players and seats. Everything counted in this game is lost and nothing is saved.'
            : 'Nothing is saved.'}
        </p>
        <div class="row">
          <TapButton onTap={() => (page = 'menu')}>Keep playing</TapButton>
          <TapButton
            class="main"
            onTap={() => {
              if (page === 'start-over') game.startOver()
              else game.discard()
              onClose()
            }}
          >
            {page === 'start-over' ? 'Start over' : 'Discard'}
          </TapButton>
        </div>
      </div>
    {/if}
  </div>
</Overlay>
