<script lang="ts">
  import { MOVE_LENGTH, NOTE_LENGTH, type WinningMoveType } from '../../core/ending'
  import type { GameRecord } from '../../core/records'
  import { db } from '../../db/database'
  import { edit } from '../../db/edit'
  import { focusFirst } from '../../ui/focus'
  import { MOVE_TYPES } from '../../ui/game-words'

  /**
   * The winning move with its type, and the note: on a game's page the only parts of a game that can still change, by anyone ("Who may
   * change what" in docs/data-and-sync.md). Each is a card with "Add" or "Change"; Save writes only what changed, with `edit`, so it is
   * shared like any edit. For a draw the winning move is asked as "How did it end?".
   */
  const { game, draw }: { game: GameRecord; draw: boolean } = $props()
  const moveTypes = new Map(MOVE_TYPES)

  /** What is being written, one draft for each card; null while the card only shows it. */
  let move = $state<{ text: string; type: WinningMoveType | null } | null>(null)
  let note = $state<string | null>(null)
  let saving = $state(false)
  let problem = $state(false)
  let message = $state('')
  let hide: ReturnType<typeof setTimeout> | undefined
  $effect(() => () => clearTimeout(hide))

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
      message = 'Saved'
      clearTimeout(hide)
      hide = setTimeout(() => (message = ''), 2600)
    } catch (error) {
      console.error(error)
      problem = true
    } finally {
      saving = false
    }
  }
</script>

{#snippet actions(part: 'move' | 'note', onCancel: () => void)}
  {#if problem}<p class="problem" role="alert">Couldn’t save. Try again.</p>{/if}
  <div class="actions">
    <button type="button" class="btn quiet" onclick={onCancel}>Cancel</button>
    <button type="button" class="btn primary" disabled={saving} onclick={() => save(part)}>Save</button>
  </div>
{/snippet}

<h3>{draw ? 'How did it end?' : 'Winning move'}</h3>
<div class="card" data-part="move">
  {#if move}
    <div use:focusFirst>
      <input
        class="field"
        maxlength={MOVE_LENGTH}
        placeholder="10 copies of Lightning Strike"
        aria-label={draw ? 'How did it end?' : 'Winning move'}
        bind:value={move.text}
      />
      <div class="chips" role="group" aria-label="Type of the final move, optional">
        {#each MOVE_TYPES as [type, label] (type)}
          <button type="button" class="chip" aria-pressed={move.type === type} onclick={() => (move!.type = move!.type === type ? null : type)}>{label}</button>
        {/each}
      </div>
      {@render actions('move', () => ((move = null), (problem = false)))}
    </div>
  {:else}
    {#if game.winningMove || game.winningMoveType}
      {#if game.winningMove}<p class="text">{game.winningMove}</p>{/if}
      {#if game.winningMoveType}<span class="tag">{moveTypes.get(game.winningMoveType)}</span>{/if}
    {:else}
      <p class="soft">Not written down.</p>
    {/if}
    <button type="button" class="change" onclick={() => (move = { text: game.winningMove, type: game.winningMoveType })}>
      {game.winningMove || game.winningMoveType ? 'Change' : 'Add'}
    </button>
  {/if}
</div>

<h3>Note</h3>
<div class="card" data-part="note">
  {#if note !== null}
    <div use:focusFirst>
      <textarea class="field" rows="3" maxlength={NOTE_LENGTH} aria-label="Note" bind:value={note}></textarea>
      {@render actions('note', () => ((note = null), (problem = false)))}
    </div>
  {:else}
    {#if game.note}<p class="text">{game.note}</p>{:else}<p class="soft">No note.</p>{/if}
    <button type="button" class="change" onclick={() => (note = game.note)}>{game.note ? 'Change' : 'Add'}</button>
  {/if}
</div>
{#if message}<p class="message" role="status">{message}</p>{/if}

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
  .change {
    display: block;
    min-height: 44px;
    margin: 0 -4px -10px auto;
    padding: 0 4px;
    border: 0;
    background: none;
    color: var(--portal);
    font-size: 15px;
    font-weight: 600;
  }
  .field {
    display: block;
    width: 100%;
    min-height: 48px;
    padding: 0 14px;
    border: 0;
    border-radius: 14px;
    background: var(--raised);
    color: var(--text);
    font-size: 16px;
  }
  textarea.field {
    padding: 12px 14px;
    resize: vertical;
  }
  .field::placeholder {
    color: var(--soft);
  }
  .field:focus-visible {
    outline: 2px solid var(--portal);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 10px;
  }
  .chip {
    max-width: 100%;
    min-height: 38px;
    padding: 0 14px;
    border: 0;
    border-radius: 99px;
    background: var(--raised);
    color: var(--soft);
    font-size: 14px;
    font-weight: 600;
  }
  .chip[aria-pressed='true'] {
    background: var(--strong);
    color: var(--on-strong);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
  }
  .btn {
    flex: 1 1 140px;
    min-height: 48px;
    padding: 0 18px;
    border: 0;
    border-radius: 14px;
    font-size: 15px;
    font-weight: 600;
  }
  .btn:disabled {
    opacity: 0.38;
  }
  .primary {
    background: var(--strong);
    color: var(--on-strong);
    font-weight: 700;
  }
  .quiet {
    background: none;
    color: var(--soft);
  }
  .problem {
    margin-top: 8px;
    color: #ff7b72;
    font-size: 14px;
  }
  .message {
    position: fixed;
    z-index: 3;
    bottom: max(24px, calc(var(--way-room) + 8px));
    left: 50%;
    max-width: min(90%, 420px);
    padding: 12px 18px;
    border-radius: 14px;
    background: var(--raised);
    box-shadow: 0 4px 18px #0008;
    font-size: 15px;
    font-weight: 600;
    text-align: center;
    translate: -50% 0;
    pointer-events: none;
  }
</style>
