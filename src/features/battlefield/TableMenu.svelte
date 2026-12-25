<script lang="ts">
  import { X, FlipHorizontal2 } from '@lucide/svelte'
  import { untrack } from 'svelte'
  import { outLife } from '../../core/out-life'
  import { changeStart, turnsOf, type Running } from '../../core/running'
  import { teamOf } from '../../core/table'
  import { bonusOf } from '../../core/turn-order'
  import '../../ui/confirm.css'
  import Overlay from '../../ui/Overlay.svelte'
  import { describe, describeSeveral } from './changes'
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

  /**
   * The menu faces the player whose turn it is when it opens, and keeps facing them while it is open, so that Undo stays where it was
   * when it takes a turn back (Norman, 2026-12-17). The arrows turn it to another side.
   */
  const sides = $derived<Side[]>([...new Set(places.map(place => place.side))])
  let side = $state<Side>(untrack(() => places[running.table.active ?? 0].side))
  const flip = () => (side = sides[(sides.indexOf(side) + 1) % sides.length])

  let page = $state<'menu' | 'start-over' | 'discard' | 'end'>('menu')
  const turns = $derived(turnsOf(running))
  /** The second of two "first" steps for one seat sets the direction (`chosenFirst`); the first step alone only says who starts. */
  const directed = (i: number) => {
    const [entry, before] = [running.timeline[i], running.timeline[i - 1]]
    return entry.kind !== 'first' || (before?.kind === 'first' && before.seat === entry.seat)
  }
  /** Life is the team's where it is shared. */
  const whose = (i: number) => (running.timeline[i].kind === 'life' ? running.table.seats.map((_, seat) => game.teamName(seat)) : game.names)
  const words = (i: number) => describe(running.timeline[i], whose(i), seat => bonusOf(running.table, seat), directed(i), outLife(running, i))
  /** The changes, newest first. A ping is one, as for Undo; who starts and the direction stay two lines. */
  const log = $derived.by(() => {
    const lines: { text: string; turn: number }[] = []
    for (let end = running.timeline.length; end > 0; ) {
      const from = running.timeline[end - 1].kind === 'first' ? end - 1 : changeStart(running.timeline, end)
      lines.push({ text: from < end - 1 ? describeSeveral(running.timeline.slice(from, end), seat => game.names[seat] ?? `Player ${seat + 1}`, seat => game.teamName(seat)) : words(from), turn: turns[from] })
      end = from
    }
    return lines
  })
  /** Who could have won: everyone who is still in. */
  const stillIn = $derived(running.table.seats.flatMap((seat, i) => (seat.out ? [] : [i])))
  const who = $derived(running.table.active === null ? '' : game.teamName(running.table.active))
  /** Who could have won as one: a seat, or a team once, by its lowest seat. */
  const sidesIn = $derived([...new Set(stillIn.map(seat => teamOf(running.table, seat)[0]))])
</script>

<!-- Back on a question goes to the list, as Keep playing does; on the list it closes the menu. -->
<Overlay {onClose} onBack={page === 'menu' ? undefined : () => (page = 'menu')}>
  <div class="menu-box" class:side={side === 'left' || side === 'right'} style:--turn="{FACING[side]}deg" role="dialog" aria-modal="true" aria-label="Menu">
    <div class="head">
      <div><h2>Turn {running.table.turn}</h2><p>{who}</p></div>
      <TapButton class="tap-area round" aria-label="Turn to another side" onTap={flip}><FlipHorizontal2 size={20} /></TapButton>
      <TapButton class="tap-area round" aria-label="Close" onTap={onClose}><X size={20} /></TapButton>
    </div>

    {#if page === 'menu'}
      <!-- The buttons, then the log of changes in the rest of the menu: under them, or beside them in a menu turned to a long side (P1, et-36). -->
      <div class="list">
        <div class="items">
          <TapButton class="tap-area item" disabled={!game.canUndo} onTap={() => game.undo()}>
            Undo<small>{game.canUndo ? log[0].text : 'Nothing yet'}</small>
          </TapButton>
          <TapButton class="tap-area item" onTap={() => (page = 'end')}>End game</TapButton>
          <TapButton class="tap-area item" onTap={() => (page = 'start-over')}>Start over</TapButton>
          <TapButton class="tap-area item" onTap={() => (page = 'discard')}>Discard game</TapButton>
        </div>
        <div class="log">
          <h3>Changes</h3>
          <!-- Newest first; it scrolls, and what goes on below fades out at its end. -->
          <div class="lines">
            {#if log.length === 0}
              <p>Nothing yet</p>
            {/if}
            {#each log as item, i (log.length - i)}
              {#if i === 0 || log[i - 1].turn !== item.turn}<h3>{item.turn === 0 ? 'Before turn 1' : `Turn ${item.turn}`}</h3>{/if}
              <p>{item.text}</p>
            {/each}
          </div>
        </div>
      </div>
    {:else if page === 'end'}
      <div class="ask-panel">
        <h2>Winner</h2>
        <div class="row">
          {#each sidesIn as seat (seat)}
            <TapButton class="tap-area" onTap={() => { game.endGame(teamOf(running.table, seat)); onClose() }}>{game.sideName(seat)}</TapButton>
          {/each}
        </div>
        <div class="row">
          <TapButton class="tap-area" onTap={() => (page = 'menu')}>Keep playing</TapButton>
          {#if sidesIn.length > 1}
            <TapButton class="tap-area" onTap={() => { game.endGame(sidesIn.flatMap(seat => teamOf(running.table, seat)).sort((a, b) => a - b)); onClose() }}>Draw</TapButton>
          {/if}
        </div>
      </div>
    {:else}
      <!-- As every question (confirm.css, et-36), with the table's own buttons. Keep playing is the main button and has the focus, so a hurried
           tap or Enter loses nothing. -->
      <div class="confirm" role="group" aria-labelledby="menu-question">
        <h2 id="menu-question" class="confirm-title">{page === 'start-over' ? 'Start over' : 'Discard game'}</h2>
        <p class="confirm-line">{page === 'start-over' ? 'Everything counted is lost. Nothing is saved.' : 'Nothing is saved.'}</p>
        <div class="confirm-buttons">
          <TapButton class="kit-button primary" autofocus onTap={() => (page = 'menu')}>Keep playing</TapButton>
          <TapButton
            class="kit-button red"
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
