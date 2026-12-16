<script lang="ts">
  import { ChevronDown, Pencil } from '@lucide/svelte'
  import { onDestroy, untrack } from 'svelte'
  import { commanderNamesOf, deckName } from '../../core/deck-names'
  import { canHave, hasBalance, PLAYER_COUNTS, TYPES } from '../../core/game-types'
  import type { Preferences } from '../../core/preferences'
  import type { DeckRecord, PlayerRecord } from '../../core/records'
  import type { RunningGame } from './running-game.svelte'
  import Sheets from './Sheets.svelte'
  import {
    freshFrom, fromLast, isEmpty, isReady, resize, reverse, setFirst, swap, type Seat, type Setup, type Sheet,
  } from './start'
  import './start.css'
  import { teamSides } from './table-layout'
  import StartTable from './StartTable.svelte'

  interface Props {
    game: RunningGame
    players: PlayerRecord[]
    decks: DeckRecord[]
    prefs: Preferences
    onPrefs: (change: Partial<Preferences>) => void
  }

  const { game, players, decks, prefs, onPrefs }: Props = $props()

  const nameOf = (id: string | null) => players.find(player => player.id === id)?.name ?? ''
  const deckOf = (id: string | null) => decks.find(deck => deck.id === id)

  const emptyTable = () => freshFrom(prefs)
  /** The last game's table, so people can switch decks. */
  function lastGame(): Setup | null {
    return game.lastTable ? fromLast(game.lastTable, players.map(player => player.id), decks.map(deck => deck.id)) : null
  }
  /** What the screen opens on: the last table, or an empty one if Settings says so. */
  function opening(): Setup {
    return (prefs.openLastTable && lastGame()) || emptyTable()
  }
  let last = $state.raw<Setup | null>(lastGame())
  let setup = $state.raw<Setup>(opening())
  let open = $state.raw<Sheet | null>(null)
  let lit = $state<number | null>(null)

  const count = $derived(setup.seats.length)
  const ready = $derived(isReady(setup))
  const nobody = $derived(isEmpty(setup))
  const teams = $derived(setup.type === 'two-headed-giant')
  const balance = $derived(hasBalance(setup.type, prefs.turnOrderBalance))

  /** "Atraxa", or "Atraxa (Wren's)" for a borrowed deck. */
  function deckLine(seat: Seat): string {
    const deck = deckOf(seat.deck)
    if (!deck) return ''
    return deck.player === seat.player ? deckName(deck) : `${deckName(deck)} (${nameOf(deck.player)}’s)`
  }

  function clear() {
    last = setup
    setup = emptyTable()
  }

  // Another default in Settings reaches a table nobody has started to fill in.
  $effect(() => {
    const fresher = emptyTable()
    if (untrack(() => isEmpty(setup))) setup = fresher
  })

  // Draws who goes first: the light runs round the table and slows down.
  let drawing: ReturnType<typeof setTimeout> | undefined
  onDestroy(() => clearTimeout(drawing))
  function draw() {
    clearTimeout(drawing)
    const winner = Math.floor(Math.random() * count)
    const quick = document.documentElement.hasAttribute('data-reduce-motion')
    let left = quick ? 0 : count * 2 + winner
    let at = quick ? winner : 0
    setup = { ...setup, first: null }
    const step = () => {
      lit = at
      if (left-- > 0) {
        at = (at + 1) % count
        drawing = setTimeout(step, 70 + 260 / (left + 1))
      } else {
        drawing = setTimeout(() => {
          lit = null
          setup = setFirst({ ...setup, first: null }, winner)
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
      turnOrderBalance: balance,
      sides: teams ? teamSides(count) : undefined,
      planechase: setup.planechase,
      first: setup.first === null ? null : { seat: setup.first, direction: teams ? 'clockwise' : setup.direction },
    })
  }
</script>

<div class="start">
  <h1 class="sr-only">Set up your game</h1>
  <div class="row">
    <button type="button" class="box grow" aria-haspopup="dialog" aria-label="Type of game: {TYPES[setup.type].label}, change" onclick={() => (open = { kind: 'type' })}>
      <span>{TYPES[setup.type].label}</span><span class="chevron"><ChevronDown /></span>
    </button>
    <button type="button" class="box" aria-pressed={setup.planechase} onclick={() => (setup = { ...setup, planechase: !setup.planechase })}>Planechase</button>
  </div>
  <div class="row">
    <div class="box count grow" role="group" aria-label="Number of players">
      {#each PLAYER_COUNTS as n (n)}
        <button type="button" aria-pressed={n === count} disabled={!canHave(setup.type, n)} onclick={() => (setup = resize(setup, n))}>{n}</button>
      {/each}
    </div>
    <button type="button" class="box" aria-label="Starting life {setup.startingLife}, change" onclick={() => (open = { kind: 'life' })}>
      {setup.startingLife} life <Pencil />
    </button>
  </div>

  <StartTable
    {setup}
    {balance}
    {teams}
    {nameOf}
    {deckLine}
    {lit}
    onSeat={seat => (open = setup.seats[seat].player ? { kind: 'seat', seat } : { kind: 'player', seat })}
    onSwap={(a, b) => (setup = swap(setup, a, b))}
    onDraw={draw}
    onReverse={() => (setup = reverse(setup))}
  />

  {#if !ready}<p class="hint">Every seat needs a player and a deck.</p>{/if}
  <div class="actions">
    {#if nobody && last && !isEmpty(last)}
      <button type="button" class="again" onclick={() => (setup = { ...last!, first: null })}>Last table</button>
    {:else if !nobody}
      <button type="button" class="again" onclick={clear}>Clear table</button>
    {/if}
    <button type="button" class="go" disabled={!ready} onclick={begin}>Start game</button>
  </div>

  {#if open}
    <Sheets {open} {setup} {players} {decks} {prefs} {onPrefs} onSetup={next => (setup = next)} onOpen={next => (open = next)} />
  {/if}
</div>
