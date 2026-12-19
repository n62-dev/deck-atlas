<script lang="ts">
  import { MOVE_LENGTH, NOTE_LENGTH, type WinningMoveType } from '../../core/ending'
  import type { GameRecord } from '../../core/records'
  import { db } from '../../db/database'
  import { edit } from '../../db/edit'
  import { closeOnBack } from '../../ui/close-on-back'
  import { focusFirst, intoView } from '../../ui/focus'
  import { MOVE_TYPES } from '../../ui/game-words'
  import { grow } from '../../ui/grow'
  import Message from '../../ui/Message.svelte'

  /**
   * The winning move with its type, and the note: on a game's page the only parts of a game that can still change, by anyone ("Who may
   * change what" in docs/data-and-sync.md). Each is a card with "Add" or "Change"; Save writes only what changed, with `edit`, so it is
   * shared like any edit. For a draw the winning move is asked as "How it ended".
   */
  const { game, draw }: { game: GameRecord; draw: boolean } = $props()
  const moveTypes = new Map(MOVE_TYPES)

  /** What is being written, one draft for each card; null while the card only shows it. */
  let move = $state<{ text: string; type: WinningMoveType | null } | null>(null)
  let note = $state<string | null>(null)
  let saving = $state(false)
  let problem = $state(false)
  let message: Message

  const cancelMove = () => ((move = null), (problem = false))
  const cancelNote = () => ((note = null), (problem = false))
  // Back closes an open card as Cancel does, and the page stays.
  $effect(() => (move ? closeOnBack(cancelMove) : undefined))
  $effect(() => (note !== null ? closeOnBack(cancelNote) : undefined))

  /** Saves only what changed, since each change wins over what others wrote before. */
  async function save(part: 'move' | 'note') {
    if (saving) return
    const values =
      part === 'move'
        ? {
            ...(move!.text.trim() !== game.winningMove && { winningMove: move!.text.trim() }),
            ...(move!.type !== game.winningMoveType && { winningMoveType: move!.type }),
          }
        : { ...(note!.trim() !== game.note && { note: note!.trim() }) }
    saving = true
    problem = false
    try {
      if (Object.keys(values).length) await edit(db, game.id, values)
      if (part === 'move') move = null
      else note = null
      message.show('Saved')
    } catch (error) {
      console.error(error)
      problem = true
    } finally {
      saving = false
    }
  }
</script>

{#snippet actions(part: 'move' | 'note', onCancel: () => void)}
  {#if problem}<p class="problem" role="alert">Not saved. Try again.</p>{/if}
  <div class="actions">
    <button type="button" class="kit-button quiet" onclick={onCancel}>Cancel</button>
    <button type="button" class="kit-button primary" disabled={saving} onclick={() => save(part)}>Save</button>
  </div>
{/snippet}

<h3>{draw ? 'How it ended' : 'Winning move'}</h3>
<div class="card" data-part="move">
  {#if move}
    <div use:focusFirst use:intoView>
      <input
        class="kit-field"
        maxlength={MOVE_LENGTH}
        placeholder="10 copies of Lightning Strike"
        aria-label={draw ? 'How it ended' : 'Winning move'}
        bind:value={move.text}
      />
      <div class="chips" role="group" aria-label="Type of the final move, optional">
        {#each MOVE_TYPES as [type, label] (type)}
          <button type="button" class="kit-chip" aria-pressed={move.type === type} onclick={() => (move!.type = move!.type === type ? null : type)}>{label}</button>
        {/each}
      </div>
      {@render actions('move', cancelMove)}
    </div>
  {:else}
    <div class="said">
      <button type="button" class="kit-link change" onclick={() => (move = { text: game.winningMove, type: game.winningMoveType })}>
        {game.winningMove || game.winningMoveType ? 'Change' : 'Add'}
      </button>
      {#if game.winningMove || game.winningMoveType}
        {#if game.winningMove}<p class="text">{game.winningMove}</p>{/if}
        {#if game.winningMoveType}<span class="tag">{moveTypes.get(game.winningMoveType)}</span>{/if}
      {:else}
        <p class="soft">None</p>
      {/if}
    </div>
  {/if}
</div>

<h3>Note</h3>
<div class="card" data-part="note">
  {#if note !== null}
    <div use:focusFirst use:intoView>
      <textarea class="kit-field" rows="3" maxlength={NOTE_LENGTH} aria-label="Note" use:grow={note} bind:value={note}></textarea>
      {@render actions('note', cancelNote)}
    </div>
  {:else}
    <div class="said">
      <button type="button" class="kit-link change" onclick={() => (note = game.note)}>{game.note ? 'Change' : 'Add'}</button>
      {#if game.note}<p class="text">{game.note}</p>{:else}<p class="soft">No note.</p>{/if}
    </div>
  {/if}
</div>
<Message fixed bind:this={message} />

<style>
  .text {
    overflow-wrap: anywhere;
    white-space: pre-line;
  }
  .tag {
    display: inline-block;
    margin-top: 8px;
    padding: 4px 10px;
    border-radius: 99px;
    background: var(--raised);
    font-size: 13px;
    font-weight: 600;
  }
  /* Fields and chips on a card are --raised (src/ui/kit.css). */
  .card {
    --kit-fill: var(--raised);
  }
  /* What was written, and "Change" or "Add" at the end of its first line (et-44, S10: a game's page fits at 412 x 840): the link floats,
     so the lines below it run the card's whole width; its tap area reaches into the card's padding. */
  .said::after {
    content: '';
    display: block;
    clear: both;
  }
  .change {
    float: right;
    margin: -14px -10px -14px 8px;
  }
  /* Wrapped rows of chips stand apart by the room their tap areas need (et-12). */
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 6px;
    margin-top: 10px;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
  }
  .actions .kit-button {
    flex: 1 1 140px;
  }
  .problem {
    margin-top: 8px;
    color: #ff7b72;
    font-size: 14px;
  }
</style>
