<script lang="ts">
  import { onMount } from 'svelte'
  import { factsOf, MOVE_LENGTH, NOTE_LENGTH, placesOf, standsFor, type Ending } from '../../core/ending'
  import type { Running } from '../../core/running'
  import { shownLife, teamOf } from '../../core/table'
  import { isDraw } from '../../core/winning'
  import { db, live } from '../../db/database'
  import { readDeckNames } from '../../db/seating'
  import { closeOnBack } from '../../ui/close-on-back'
  import { listOf, MOVE_TYPES } from '../../ui/game-words'
  import { grow } from '../../ui/grow'
  import { lifeText } from './changes'
  import { duration, ordinal } from './end'
  import './end-screen.css'
  import { GRAVES } from './gravestone'
  import type { RunningGame } from './running-game.svelte'

  interface Props {
    game: RunningGame
    running: Running
    ending: Ending
  }

  const { game, running, ending }: Props = $props()

  const deckNames = live(() => readDeckNames(db, game.seats))
  const nameOf = (seat: number) => game.names[seat] ?? `Player ${seat + 1}`
  const deckOf = (seat: number) => $deckNames?.[seat] ?? ''

  const table = $derived(running.table)
  /** A seat on its own, or with teams (Two-Headed Giant, Archenemy) its whole team. */
  const unit = (seat: number) => teamOf(table, seat)
  const unitName = (seat: number) => unit(seat).map(nameOf).join(' + ')
  const unitDecks = (seat: number) => unit(seat).map(deckOf).filter(Boolean).join(' · ')
  /** Only the first seat of a team stands for it. */
  const firstOfUnit = (seat: number) => unit(seat)[0] === seat

  /** Whose life and way out stand for a place: in Emperor the emperor's. */
  const lead = (seat: number) => standsFor(table, seat)
  /** Emperor: whose life and way out it is, as the others of the team have their own. */
  const whose = (seat: number) => (table.apart ? `${nameOf(lead(seat))}: ` : '')
  const draw = $derived(isDraw(table, ending.winners))
  const places = $derived(placesOf(running, ending.winners).filter(({ seat }) => firstOfUnit(seat)))
  const facts = $derived(factsOf(running, ending.endedAt))
  const winners = $derived(listOf(draw ? ending.winners.filter(firstOfUnit).map(unitName) : ending.winners.map(nameOf)))
  const lines = $derived(
    [
      facts.longestTurn && ['Longest turn', nameOf(facts.longestTurn.seat), duration(facts.longestTurn.ms)],
      facts.biggestHit && ['Biggest hit', nameOf(facts.biggestHit.seat), `−${facts.biggestHit.amount}`],
      facts.mostDamage && ['Commander damage dealt', game.commanderLabel(facts.mostDamage.from, facts.mostDamage.commander), `${facts.mostDamage.total}`],
    ].filter(Boolean) as [string, string, string][]
  )

  let changing = $state(false)
  // Back closes "Change result" as Close does, before it goes back to the game.
  $effect(() => (changing ? closeOnBack(() => (changing = false)) : undefined))

  // The tap that ended the game must not land on this screen too.
  let shield = $state(true)
  onMount(() => {
    const timer = setTimeout(() => (shield = false), 400)
    return () => clearTimeout(timer)
  })
</script>

<div class="end" class:shield role="region" aria-label="End of the game">
  <div class="page">
    <header>
      <h1>{draw ? 'Draw' : `${winners} ${ending.winners.length > 1 ? 'win' : 'wins'}`}</h1>
      <p>{draw ? winners : ending.winners.map(deckOf).filter(Boolean).join(' · ')}</p>
      {#if changing}
        <div class="change">
          <p>{table.win === 'across' ? 'Two neighbours win, any others draw.' : 'More than one is a draw.'}</p>
          <div class="chips">
            {#each table.seats as _, seat (seat)}
              {#if firstOfUnit(seat)}
                <button type="button" class="kit-chip" aria-pressed={ending.winners.includes(seat)} onclick={() => game.toggleWinner(seat)}>{unitName(seat)}</button>
              {/if}
            {/each}
          </div>
          <button type="button" class="kit-button quiet pill" onclick={() => (changing = false)}>Close</button>
        </div>
      {:else}
        <button type="button" class="kit-button quiet pill" onclick={() => (changing = true)}>Change result</button>
      {/if}
    </header>

    <label class="label" for="end-move">{draw ? 'How it ended' : 'Winning move'}</label>
    <input
      id="end-move"
      class="kit-field"
      maxlength={MOVE_LENGTH}
      autocomplete="off"
      enterkeyhint="done"
      placeholder="10 copies of Lightning Strike"
      value={ending.move}
      oninput={event => game.describeEnding({ move: event.currentTarget.value })}
    />
    <div class="chips" role="group" aria-label="Type of the final move, optional">
      {#each MOVE_TYPES as [type, label] (type)}
        <button type="button" class="kit-chip" aria-pressed={type === ending.moveType} onclick={() => game.describeEnding({ moveType: type === ending.moveType ? null : type })}>{label}</button>
      {/each}
    </div>

    <h2>Places</h2>
    <ol class="places">
      {#each places as { seat, place, shared, won } (seat)}
        {@const out = table.seats[lead(seat)].out}
        <li class:top={won}>
          <b>{won && draw ? '=' : ordinal(place)}</b>
          <span><strong>{unitName(seat)}</strong><small>{unitDecks(seat)}</small></span>
          <em>
            {#if won}
              {draw ? 'draw' : `${whose(seat)}${lifeText(shownLife(table.seats[lead(seat)]))} life left`}
            {:else if out}
              {@const Symbol = GRAVES[out.how].icon}<Symbol aria-hidden="true" />{whose(seat)}{game.epitaph(lead(seat)).how}<br />turn {out.turn}
            {:else}
              still in{shared ? ', shared place' : ''}
            {/if}
          </em>
        </li>
      {/each}
    </ol>

    <h2>The game</h2>
    <div class="facts">
      <div><small>Length</small><b>{duration(ending.endedAt - game.startedAt)}</b></div>
      <div class="turns">
        <small>Turns</small>
        <span>
          <button type="button" class="tap-area" aria-label="One turn less" onclick={() => game.describeEnding({ turns: ending.turns - 1 })}>−</button>
          <b>{ending.turns}</b>
          <button type="button" class="tap-area" aria-label="One turn more" onclick={() => game.describeEnding({ turns: ending.turns + 1 })}>+</button>
        </span>
      </div>
      {#each lines as [title, who, value] (title)}
        <div><small>{title}</small><b>{value}</b><small>{who}</small></div>
      {/each}
    </div>

    <label class="label" for="end-note">Description</label>
    <textarea
      id="end-note"
      class="kit-field"
      rows="3"
      maxlength={NOTE_LENGTH}
      placeholder="Note"
      value={ending.note}
      use:grow={ending.note}
      oninput={event => game.describeEnding({ note: event.currentTarget.value })}
    ></textarea>
  </div>

  <footer>
    {#if game.saveFailed}
      <p role="alert">Not saved. Try Done again.</p>
    {/if}
    <button type="button" disabled={game.saving} onclick={() => game.backToGame()}>Back to game</button>
    <button type="button" class="main" disabled={game.saving} onclick={() => game.finish()}>{game.saving ? 'Saving…' : 'Done'}</button>
  </footer>
</div>
