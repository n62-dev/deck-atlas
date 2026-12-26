<script lang="ts">
  import { Pencil } from '@lucide/svelte'
  import { onDestroy, onMount, untrack } from 'svelte'
  import { commanderNamesOf, deckName } from '../../core/deck-names'
  import { balanceFor, MODES, oneAgainstRest, teamsInColumns } from '../../core/game-types'
  import { damageOf, type Preferences } from '../../core/preferences'
  import type { DeckRecord, PlayerRecord } from '../../core/records'
  import { planeCards } from '../../ui/planes.svelte'
  import { schemeCards } from '../../ui/schemes.svelte'
  import PlaneFace from './PlaneFace.svelte'
  import type { RunningGame } from './running-game.svelte'
  import Sheets from './Sheets.svelte'
  import {
    cleared, drawFirst, fairIndex, firstAtStart, firstsFor, freshFrom, fromLast, isEmpty, isReady, reverse, sidesFor, swap, type Seat, type Setup, type Sheet,
  } from './start'
  import './start.css'
  import type { StartSetup } from './start-setup.svelte'
  import StartTable from './StartTable.svelte'

  interface Props {
    game: RunningGame
    players: PlayerRecord[]
    decks: DeckRecord[]
    prefs: Preferences
    /** The table, shared with the window for a new game. */
    table: StartSetup
    /** Opens the window for a new game, for the type and the number of players. */
    onChooseGame: () => void
  }

  const { game, players, decks, prefs, table, onChooseGame }: Props = $props()

  const nameOf = (id: string | null) => players.find(player => player.id === id)?.name ?? ''
  const deckOf = (id: string | null) => decks.find(deck => deck.id === id)

  const emptyTable = () => freshFrom(prefs)
  /** The last game's table, so people can switch decks. */
  function lastGame(): Setup | null {
    return game.lastTable ? fromLast(game.lastTable, players.map(player => player.id), decks.map(deck => deck.id), prefs) : null
  }
  /** What the screen opens on: the last table, or an empty one if Settings says so. */
  function opening(): Setup {
    return (prefs.openLastTable && lastGame()) || emptyTable()
  }
  let last = $state.raw<Setup | null>(lastGame())
  onMount(() => {
    table.current = opening()
    return () => (table.current = null)
  })
  const setup = $derived(table.current ?? opening())
  /** Archenemy: who goes first is alone against the others and has schemes instead of planes (Norman, 2026-12-25). */
  const alone = $derived(oneAgainstRest(setup.type))
  // Planechase's cards, and the schemes, are asked for while they are on here (if none are kept or they are a week old), never as the game starts.
  $effect(() => {
    if (setup.planechase) void planeCards.refresh()
    if (alone) void schemeCards.refresh()
  })
  const set = (next: Setup) => (table.current = next)
  let open = $state.raw<Sheet | null>(null)
  let lit = $state<number | null>(null)

  const count = $derived(setup.seats.length)
  const ready = $derived(isReady(setup))
  const nobody = $derived(isEmpty(setup))
  const teams = $derived(teamsInColumns(setup.type))
  const balance = $derived(balanceFor(setup.type, count, prefs.turnOrderBalance))

  /** "Atraxa", or "Atraxa (Wren's)" for a borrowed deck. */
  function deckLine(seat: Seat): string {
    const deck = deckOf(seat.deck)
    if (!deck) return ''
    return deck.player === seat.player ? deckName(deck) : `${deckName(deck)} (${nameOf(deck.player)}’s)`
  }

  function clear() {
    last = setup
    set(cleared(setup))
  }

  // Another default in Settings reaches a table nobody has started to fill in.
  $effect(() => {
    const fresher = emptyTable()
    if (untrack(() => isEmpty(setup))) set(fresher)
  })

  // Draws who goes first, and the direction if Settings rolls it: the light runs round the table and slows down.
  let drawing: ReturnType<typeof setTimeout> | undefined
  onDestroy(() => clearTimeout(drawing))
  function draw() {
    clearTimeout(drawing)
    const drawn = drawFirst(firstsFor(setup))
    const [winner, direction] = [drawn.seat, prefs.rollTurnDirection ? drawn.direction : null]
    const quick = document.documentElement.hasAttribute('data-reduce-motion')
    // The light starts on a random seat too, so the run does not always look the same.
    const from = fairIndex(count)
    let left = quick ? 0 : count * 2 + (winner - from + count) % count
    let at = quick ? winner : from
    set({ ...setup, first: null, direction: null })
    const step = () => {
      lit = at
      if (left-- > 0) {
        at = (at + 1) % count
        drawing = setTimeout(step, 70 + 260 / (left + 1))
      } else {
        drawing = setTimeout(() => {
          lit = null
          set({ ...setup, first: winner, direction })
        }, 350)
      }
    }
    step()
  }

  function begin() {
    if (!ready) return
    const seats = setup.seats.map(seat => ({ player: seat.player!, deck: seat.deck! }))
    game.start({
      seats,
      names: seats.map(seat => nameOf(seat.player)),
      commanders: seats.map(seat => (deckOf(seat.deck)?.secondCommander ? 2 : 1)),
      commanderNames: seats.map(seat => { const deck = deckOf(seat.deck); return deck ? commanderNamesOf(deck) : [] }),
      type: setup.type,
      startingLife: setup.startingLife,
      balance: prefs.turnOrderBalance,
      commanderDamage: damageOf(prefs, setup.type),
      sides: sidesFor(setup.type, count),
      planechase: setup.planechase && !alone,
      planeIds: setup.planechase && !alone ? planeCards.deck(prefs.planeSets).map(card => card.id) : [],
      first: firstAtStart(setup, prefs, teams || alone),
    })
  }
</script>

<div class="start">
  <h1 class="sr-only">Set up your game</h1>
  <div class="row">
    <button type="button" class="tap-area box grow game" aria-haspopup="dialog" aria-label="Type of game and players: {MODES[setup.type].label}, {count} players, change" onclick={onChooseGame}>
      <span class="what">{MODES[setup.type].label}<small>{count} players</small></span>
    </button>
    {#if !alone}<button type="button" class="tap-area box" aria-label="Planechase" aria-pressed={setup.planechase} onclick={() => set({ ...setup, planechase: !setup.planechase })}><span class="long">Planechase</span><span class="short"><PlaneFace face="planeswalk" /></span></button>{/if}
    <button type="button" class="tap-area box" aria-label="Starting life {setup.startingLife}, change" onclick={() => (open = { kind: 'life' })}>
      {setup.startingLife}<span class="long">life <Pencil /></span>
    </button>
  </div>

  <StartTable
    {setup}
    {balance}
    {teams}
    {alone}
    emperors={MODES[setup.type].win === 'emperor' ? firstsFor(setup) : null}
    {nameOf}
    {deckLine}
    {lit}
    draws={prefs.rollTurnOrder}
    onSeat={seat => (open = setup.seats[seat].player ? { kind: 'seat', seat } : { kind: 'player', seat })}
    onSwap={(a, b) => set(swap(setup, a, b))}
    onDraw={draw}
    onReverse={() => set(reverse(setup))}
  />

  <div class="actions">
    {#if nobody && last && !isEmpty(last)}
      <button type="button" class="again" onclick={() => set({ ...last!, first: null, direction: null })}>Last table</button>
    {:else if !nobody}
      <button type="button" class="again red" onclick={clear}>Clear table</button>
    {/if}
    <button type="button" class="go" disabled={!ready} onclick={begin}>Start game</button>
  </div>

  {#if open}
    <Sheets {open} {setup} {players} {decks} {prefs} onSetup={set} onOpen={next => (open = next)} />
  {/if}
</div>
