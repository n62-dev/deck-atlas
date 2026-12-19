<script lang="ts">
  import { sameName } from '../../core/names'
  import { deckName } from '../../core/deck-names'
  import type { Preferences } from '../../core/preferences'
  import type { DeckRecord, PlayerRecord } from '../../core/records'
  import { db } from '../../db/database'
  import { addDeck, addPlayer } from '../../db/seating'
  import { focusFirst } from '../../ui/focus'
  import NewDeck from '../../ui/NewDeck.svelte'
  import LifeSheet from './LifeSheet.svelte'
  import Sheet from './Sheet.svelte'
  import {
    chooseLife, clearSeat, drawDirection, playedAt, seatDeck, seatPlayer, setFirst, swap, type Setup, type Sheet as Open,
  } from './start'

  interface Props {
    open: Open
    setup: Setup
    players: PlayerRecord[]
    decks: DeckRecord[]
    prefs: Preferences
    onSetup: (setup: Setup) => void
    onOpen: (open: Open | null) => void
  }

  const { open, setup, players, decks, prefs, onSetup, onOpen }: Props = $props()

  const count = $derived(setup.seats.length)
  const close = () => onOpen(null)
  const nameOf = (id: string | null) => players.find(player => player.id === id)?.name ?? ''
  const deckOf = (id: string | null) => decks.find(deck => deck.id === id)
  const deckText = (id: string | null) => {
    const deck = deckOf(id)
    return deck ? deckName(deck) : ''
  }

  let name = $state('')
  let problem = $state(false)
  // The name typed is someone's already: they can be seated instead (et-30).
  const existing = $derived(players.find(player => sameName(player.name, name)) ?? null)
  const known = $derived(existing !== null)

  // Something new is only saved once the database says so; then the seat takes it.
  async function save(work: () => Promise<void>) {
    problem = false
    try {
      await work()
    } catch (error) {
      console.error(error)
      problem = true
    }
  }

  const choosePlayer = (seat: number, player: string) => {
    const next = seatPlayer(setup, seat, player)
    onSetup(next)
    // Someone who was already there trades places; whoever sits there now only needs a deck if they have none.
    onOpen(next.seats[seat].deck === null ? { kind: 'deck', seat } : null)
  }

  const addGuest = (seat: number) => save(async () => {
    const id = await addPlayer(db, name.trim())
    name = ''
    onSetup(seatPlayer(setup, seat, id))
    onOpen({ kind: 'deck', seat })
  })

  const addNewDeck = (seat: number, owner: string, commander: string, second: string) => save(async () => {
    onSetup(seatDeck(setup, seat, await addDeck(db, owner, commander, second)))
    close()
  })

  function lists(seat: number) {
    const player = setup.seats[seat].player
    return { own: decks.filter(deck => deck.player === player), others: decks.filter(deck => deck.player !== player) }
  }
</script>

{#snippet deckItem(seat: number, deck: DeckRecord)}
  {@const by = playedAt(setup, seat, deck.id)}
  <button
    type="button"
    class="item"
    class:on={setup.seats[seat].deck === deck.id}
    disabled={by !== null}
    onclick={() => { onSetup(seatDeck(setup, seat, deck.id)); close() }}
  >
    {deckName(deck)}
    {#if by !== null}<small>played by {nameOf(setup.seats[by].player)}</small>
    {:else if deck.player !== setup.seats[seat].player}<small>{nameOf(deck.player)}’s</small>{/if}
  </button>
{/snippet}

{#if open.kind === 'life'}
  <LifeSheet life={setup.startingLife} {count} onChange={life => onSetup(chooseLife(setup, life, prefs))} onClose={close} />
{:else if open.kind === 'player'}
  {@const seat = open.seat}
  <Sheet title="Pick a player" {seat} {count} onClose={close}>
    {#if players.length === 0}
      <p class="note">Nobody yet</p>
    {/if}
    <div class="list two">
      {#each players as player (player.id)}
        {@const at = setup.seats.findIndex(other => other.player === player.id)}
        <button type="button" class="item" class:on={at === seat} onclick={() => choosePlayer(seat, player.id)}>
          {player.name}
          {#if at >= 0 && at !== seat}<small>swap</small>{/if}
        </button>
      {/each}
    </div>
    <div class="list">
      <button type="button" class="item" onclick={() => onOpen({ kind: 'new-player', seat })}>+ Someone new</button>
    </div>
  </Sheet>
{:else if open.kind === 'new-player'}
  {@const seat = open.seat}
  <Sheet title="Someone new" {seat} {count} upright onClose={close}>
    <form class="write" use:focusFirst onsubmit={event => { event.preventDefault(); if (name.trim() && !known) void addGuest(seat) }}>
      <input class="kit-field" bind:value={name} maxlength="40" autocomplete="off" placeholder="Name" aria-label="Name" />
      <button disabled={!name.trim() || known}>Add</button>
    </form>
    {#if existing}
      <p class="problem" role="alert">Already in the list</p>
      <button type="button" class="item take" onclick={() => choosePlayer(seat, existing.id)}>Seat {existing.name}</button>
    {/if}
    {#if problem}<p class="problem" role="alert">Not saved. Try again.</p>{/if}
  </Sheet>
{:else if open.kind === 'deck'}
  {@const seat = open.seat}
  {@const { own, others } = lists(seat)}
  <Sheet title="{nameOf(setup.seats[seat].player)}’s deck" {seat} {count} onClose={close}>
    <div class="list wide">
      {#each own as deck (deck.id)}{@render deckItem(seat, deck)}{/each}
      <button type="button" class="item" onclick={() => onOpen({ kind: 'new-deck', seat })}>+ New deck</button>
    </div>
    {#if others.length > 0}
      <h3>Borrow</h3>
      <div class="list wide">
        {#each others as deck (deck.id)}{@render deckItem(seat, deck)}{/each}
      </div>
    {/if}
  </Sheet>
{:else if open.kind === 'new-deck'}
  {@const seat = open.seat}
  <Sheet title="{nameOf(setup.seats[seat].player)}’s new deck" {seat} {count} upright onClose={close}>
    <NewDeck owner={setup.seats[seat].player!} {players} onAdd={(owner, commander, second) => addNewDeck(seat, owner, commander, second)} />
    {#if problem}<p class="problem" role="alert">Not saved. Try again.</p>{/if}
  </Sheet>
{:else if open.kind === 'seat'}
  {@const seat = open.seat}
  {@const at = setup.seats[seat]}
  <Sheet title={nameOf(at.player)} {seat} {count} onClose={close}>
    <div class="list wide">
      <button type="button" class="item strong" onclick={() => onOpen({ kind: 'deck', seat })}>
        {at.deck ? deckText(at.deck) : 'Choose a deck'}{#if at.deck}<small>Change deck</small>{/if}
      </button>
      <button type="button" class="item" onclick={() => onOpen({ kind: 'player', seat })}>{nameOf(at.player)}<small>Change player</small></button>
      <button type="button" class="item" onclick={() => { onSetup(setFirst(setup, seat, prefs.rollTurnDirection ? drawDirection() : null)); close() }}>
        {setup.first === seat ? 'Doesn’t go first' : 'Goes first'}
      </button>
      <button type="button" class="item red" onclick={() => { onSetup(clearSeat(setup, seat)); close() }}>Clear seat</button>
    </div>
    <h3>Swap with</h3>
    <div class="list two">
      {#each setup.seats as other, k (k)}
        {#if k !== seat}
          <button type="button" class="item" onclick={() => { onSetup(swap(setup, seat, k)); close() }}>{nameOf(other.player) || `Seat ${k + 1}`}</button>
        {/if}
      {/each}
    </div>
  </Sheet>
{/if}
