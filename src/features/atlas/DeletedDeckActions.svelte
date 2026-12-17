<script lang="ts">
  import type { DeckRecord } from '../../core/records'
  import { db, type Database } from '../../db/database'
  import { deleteDeckForGood, notSaved, restoreDeck } from '../../db/deck-form'
  import { closeOnBack } from '../../ui/close-on-back'

  /**
   * The buttons on a deleted deck's page, for whoever may change it: Restore and "Delete for good", which both ask first, and the link.
   * `played` says whether it has games, which still count. See "Built in 8a" in docs/atlas-design.md.
   */
  const { deck, played, onRestored, onGone }: { deck: DeckRecord; played: boolean; onRestored: () => void; onGone: () => void } = $props()

  let asking = $state<'restore' | 'delete' | null>(null)
  let problem = $state('')
  // Back closes the question as Cancel does.
  $effect(() => (asking ? closeOnBack(() => (asking = null)) : undefined))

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
  <div class="ask">
    <b>Restore this deck?</b>
    <button type="button" class="btn" onclick={() => run(restoreDeck, onRestored)}>Restore</button>
    <button type="button" class="btn quiet" onclick={() => (asking = null)}>Cancel</button>
  </div>
{:else if asking === 'delete'}
  <div class="ask">
    <b>Delete this deck for good?</b>
    <p>It can’t be restored.{played ? ' Its games still count.' : ''}</p>
    <button type="button" class="btn danger" onclick={() => run(deleteDeckForGood, onGone)}>Delete for good</button>
    <button type="button" class="btn quiet" onclick={() => (asking = null)}>Keep it</button>
  </div>
{:else}
  <div class="actions">
    <button type="button" class="btn" onclick={() => (asking = 'restore')}>Restore</button>
    {#if deck.deckUrl}<a class="btn" href={deck.deckUrl} target="_blank" rel="noreferrer">Deck list ↗</a>{/if}
    <button type="button" class="btn danger" onclick={() => (asking = 'delete')}>Delete for good</button>
  </div>
{/if}
{#if problem}<p class="problem" role="alert">{problem}</p>{/if}

<style>
  /* The buttons as on the deck's page; red and quiet as in the form's "Delete this deck?" (deck-form.css). */
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
  }
  .btn {
    display: inline-flex;
    flex: 1 1 140px;
    align-items: center;
    justify-content: center;
    min-height: 48px;
    padding: 0 18px;
    border: 0;
    border-radius: 14px;
    background: var(--raised);
    color: var(--text);
    font-size: 15px;
    font-weight: 600;
    text-decoration: none;
  }
  .danger {
    background: none;
    color: #ff7b72;
  }
  .quiet {
    background: none;
    color: var(--soft);
  }
  .ask {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 12px;
    padding: 14px;
    border: 1px solid var(--line);
    border-radius: 18px;
    background: var(--tile);
  }
  .ask p {
    margin: 0;
    color: var(--soft);
  }
  .ask .btn {
    flex: none;
  }
  .problem {
    margin: 8px 2px 0;
    color: #ff7b72;
    font-size: 14px;
  }
</style>
