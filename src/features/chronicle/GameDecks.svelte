<script lang="ts">
  import { deckTwice, type DeckChoice } from '../../core/game-decks'
  import { db } from '../../db/database'
  import { changeDecks, readDeckChoices } from '../../db/game-admin'
  import { closeOnBack } from '../../ui/close-on-back'
  import { focusFirst, intoView } from '../../ui/focus'
  import DeckSelect from './DeckSelect.svelte'

  /**
   * The decks of a finished game, put right by the admin (Norman, 2026-12-24): a field for each player, in the order they sat, with their own decks first and then
   * everyone else's (a borrowed deck). Only the decks change, never the players, the winner or how the game went (src/core/game-decks.ts).
   */
  const { id, onClose }: { id: string; onClose: (saved: boolean) => void } = $props()

  /** Read once, so that what is picked stays while others change something. */
  let seats = $state<DeckChoice[] | null>(null)
  let saving = $state(false)
  let problem = $state(false)
  /** Not greyed out in the lists: two players' decks could then not be swapped. */
  const twice = $derived(deckTwice(seats?.map(seat => seat.deck) ?? []))
  $effect(() => void readDeckChoices(db, id).then(read => (seats = read)))
  $effect(() => closeOnBack(() => onClose(false)))

  async function save() {
    if (saving || !seats || twice) return
    saving = true
    problem = false
    try {
      await changeDecks(db, id, seats.map(seat => seat.deck))
      onClose(true)
    } catch (error) {
      console.error(error)
      problem = true
    } finally {
      saving = false
    }
  }
</script>

{#if seats}
  <form class="card" aria-label="Change decks" use:focusFirst use:intoView onsubmit={event => (event.preventDefault(), void save())}>
    {#each seats as seat, index (index)}
      <label for="game-deck-{index}">{seat.player}</label>
      <DeckSelect id="game-deck-{index}" bind:value={seat.deck} owners={seat.owners} />
    {/each}
    {#if twice}<p class="problem" role="status">Two players have the same deck</p>{/if}
    {#if problem}<p class="problem" role="alert">Not saved. Try again.</p>{/if}
    <div class="actions">
      <button type="button" class="kit-button quiet" onclick={() => onClose(false)}>Cancel</button>
      <button type="submit" class="kit-button primary" disabled={saving || twice}>Save</button>
    </div>
  </form>
{/if}

<style>
  /* Fields on a card are --raised (src/ui/kit.css). */
  .card {
    --kit-fill: var(--raised);
  }
  label {
    display: block;
    margin: 12px 2px 6px;
    font-size: 14px;
    font-weight: 600;
  }
  label:first-child {
    margin-top: 0;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 16px;
  }
  .actions .kit-button {
    flex: 1 1 140px;
  }
  .problem {
    margin-top: 8px;
    font-weight: 600;
    font-size: 14px;
  }
</style>
