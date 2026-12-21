<script lang="ts">
  import type { DeckRecord } from '../../core/records'
  import { db, type Database } from '../../db/database'
  import { deleteDeckForGood, notSaved, restoreDeck } from '../../db/deck-form'
  import { closeOnBack } from '../../ui/close-on-back'
  import Confirm from '../../ui/Confirm.svelte'
  import ConfirmDialog from '../../ui/ConfirmDialog.svelte'

  /**
   * The buttons on a deleted deck's page, for whoever may change it: Restore, and "Delete for good" only for its owner (`forGood`, et-49),
   * which both ask first (for good: the deck's name typed 1:1, Norman 2026-12-20); anyone else reads who can. `forGood` is also the admin's, for a deck whose owner has no device. The link is in the page's owner line (et-40).
   * `played` says whether it has games, which still count. See "Built in 8a" in docs/atlas-design.md.
   */
  const { deck, name, ownerName, forGood, played, onRestored, onGone }: {
    deck: DeckRecord
    /** The deck's name, which "Delete for good" asks to be typed. */
    name: string
    ownerName: string
    forGood: boolean
    played: boolean
    onRestored: () => void
    onGone: () => void
  } = $props()

  let asking = $state<'restore' | 'delete' | null>(null)
  let problem = $state('')
  // Back closes the question as Cancel does (the dialog for "for good" does it itself).
  $effect(() => (asking === 'restore' ? closeOnBack(() => (asking = null)) : undefined))

  async function run(action: (db: Database, id: string) => Promise<void>, then: () => void) {
    problem = ''
    try {
      await action(db, deck.id)
      then()
    } catch (error) {
      console.error(error)
      problem = notSaved(error)
    }
  }
</script>

{#if asking === 'restore'}
  <div class="asking">
    <Confirm title="Restore deck" lines={['It goes back into the lists.']} keep="Cancel" act="Restore" onKeep={() => (asking = null)} onAct={() => run(restoreDeck, onRestored)} />
  </div>
{:else}
  <div class="actions">
    <button type="button" class="kit-button" onclick={() => (asking = 'restore')}>Restore</button>
    {#if forGood}<button type="button" class="kit-button red" onclick={() => (asking = 'delete')}>Delete for good</button>{/if}
  </div>
  {#if !forGood}<p class="soft">Only {ownerName || 'its owner'} can permanently delete it.</p>{/if}
{/if}
{#if asking === 'delete'}
  <ConfirmDialog
    title="Delete deck for good"
    message={`It can’t be restored.${played ? ' Its games still count.' : ''}`}
    confirmLabel="Delete for good"
    destructive
    typeToConfirm={name}
    onCancel={() => (asking = null)}
    onConfirm={() => {
      asking = null
      void run(deleteDeckForGood, onGone)
    }}
  />
{/if}
{#if problem}<p class="problem" role="alert">{problem}</p>{/if}

<style>
  /* The kit's buttons (C1); red as the form's "Delete this deck". Both questions as every question (Confirm.svelte). */
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
  }
  .actions .kit-button {
    flex: 1 1 140px;
  }
  .asking {
    margin-top: 12px;
  }
  .soft {
    margin: 8px 2px 0;
    color: var(--soft);
    font-size: 14px;
  }
  .problem {
    margin: 8px 2px 0;
    color: #ff7b72;
    font-size: 14px;
  }
</style>
