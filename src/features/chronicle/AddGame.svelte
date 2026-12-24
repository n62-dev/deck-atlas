<script lang="ts">
  import { addedGame, EMPTY_SEAT, MOST_SEATS, tonight, usualTime, type AddChoices, type AddedSeat } from '../../core/add-game'
  import { NOTE_LENGTH } from '../../core/ending'
  import { addGame, readAddChoices } from '../../db/add-game'
  import { db } from '../../db/database'
  import { grow } from '../../ui/grow'
  import DeckSelect from './DeckSelect.svelte'
  import Page from './Page.svelte'

  /**
   * Adding a game that was played without the app, on one page (Norman's pick A of mockups/add-game.html, 2026-12-24), for the admin's device: the evening and time, who
   * played with which deck, "Won", a note. A player's last deck is filled in, unless it is at another seat. Lines left empty don't count; several winners are a draw. Two players are a Duel.
   */
  const { onBack, onAdded }: { onBack: () => void; onAdded: (id: string) => void } = $props()

  let choices = $state<AddChoices | null>(null)
  let day = $state(tonight(Date.now()))
  /** The time as it was typed; null until then: the usual one. */
  let typed = $state<string | null>(null)
  const time = $derived(typed ?? usualTime(day, Date.now()))
  let seats = $state<AddedSeat[]>(Array.from({ length: 4 }, () => ({ ...EMPTY_SEAT })))
  let note = $state('')
  let saving = $state(false)
  let problem = $state(false)
  const ready = $derived(addedGame({ day, time, seats, note }, Date.now()) !== null)
  $effect(() => void readAddChoices(db).then(read => (choices = read)))

  const playerOf = (id: string) => choices?.players.find(player => player.id === id)
  /** The decks at the other seats. */
  const takenFrom = (seat: AddedSeat) => seats.flatMap(other => (other !== seat && other.player && other.deck ? [other.deck] : []))
  function choosePlayer(seat: AddedSeat, id: string) {
    seat.player = id
    const last = playerOf(id)?.last ?? ''
    seat.deck = takenFrom(seat).includes(last) ? '' : last
    if (!id) seat.won = false
  }

  async function add() {
    if (saving || !ready) return
    saving = true
    problem = false
    try {
      onAdded(await addGame(db, $state.snapshot({ day, time, seats, note })))
    } catch (error) {
      console.error(error)
      problem = true
      saving = false
    }
  }
</script>

<Page label="Add a game" title="Add a game" {onBack}>
  {#if choices}
    <form onsubmit={event => (event.preventDefault(), void add())}>
      <div class="when">
        <div>
          <h3><label for="added-day">When</label></h3>
          <input id="added-day" class="kit-field" type="date" max={tonight(Date.now())} bind:value={day} />
        </div>
        <div>
          <h3><label for="added-time">Time</label></h3>
          <input id="added-time" class="kit-field" type="time" bind:value={() => time, value => (typed = value)} />
        </div>
      </div>

      <h3>Players</h3>
      {#each seats as seat, index (index)}
        <div class="card seat" role="group" aria-label="Player {index + 1}">
          <select class="kit-field" aria-label="Player" value={seat.player} onchange={event => choosePlayer(seat, event.currentTarget.value)}>
            <option value="">Player</option>
            {#each choices.players as { id, name } (id)}
              <option value={id} disabled={seats.some(other => other !== seat && other.player === id)}>{name}</option>
            {/each}
          </select>
          {#if seat.player}
            <DeckSelect bind:value={seat.deck} owners={playerOf(seat.player)?.owners ?? []} empty="Deck" taken={takenFrom(seat)} aria-label="Deck" />
            <button type="button" class="kit-chip" aria-pressed={seat.won} onclick={() => (seat.won = !seat.won)}>Won</button>
          {/if}
        </div>
      {/each}
      {#if seats.length < MOST_SEATS}<button type="button" class="kit-link" onclick={() => seats.push({ ...EMPTY_SEAT })}>+ Player</button>{/if}

      <h3><label for="added-note">Note</label></h3>
      <textarea id="added-note" class="kit-field" rows="2" maxlength={NOTE_LENGTH} use:grow={note} bind:value={note}></textarea>

      {#if problem}<p class="problem" role="alert">Not saved. Try again.</p>{/if}
      <button type="submit" class="kit-button primary save" disabled={!ready || saving}>Add the game</button>
    </form>
  {/if}
</Page>

<style>
  /* Beside each other, or on a narrow phone under each other: a time with AM or PM needs the room. */
  .when {
    display: flex;
    flex-wrap: wrap;
    column-gap: 8px;
  }
  .when > div {
    flex: 1 1 8.5rem;
  }
  /* Fields and chips on a card are --raised (src/ui/kit.css). */
  .seat {
    --kit-fill: var(--raised);
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
  }
  .seat > select {
    grid-column: 1 / -1;
  }
  .save {
    width: 100%;
    margin-top: 22px;
  }
  .problem {
    margin-top: 12px;
    font-weight: 600;
  }
</style>
