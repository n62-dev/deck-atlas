<script lang="ts">
  import { count } from './count'
  import { readWaiting, type WaitingEdits } from '../../db/admin-panel'
  import { db, live } from '../../db/database'
  import { settleWaiting } from '../../members-panel'
  import ConfirmDialog from '../../ui/ConfirmDialog.svelte'
  import { dayOf } from '../../ui/when'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'

  /**
   * "Waiting edits" in the admin panel: what a removed device made that the admin had not got (last night's game), one card for each device, all or nothing (docs/members-design.md
   * section 4). "Add them" puts them into `kept`; "Drop them" (a question first) into `dropped`; both are list changes that ask for the passkey if the list has one. The card stays until one of the two.
   */
  const { onDone }: { onDone: (text: string) => void } = $props()

  const waiting = live(() => readWaiting(db))
  let dropping = $state<WaitingEdits | null>(null)
  const saving = new Attempt()

  const what = (row: WaitingEdits) => {
    const part = (count: number, one: string, many = `${one}s`) => (count > 0 ? [`${count === 1 ? `a ${one}` : `${count} ${many}`}`] : [])
    return [...part(row.kinds.games, 'game'), ...part(row.kinds.decks, 'deck change', 'deck changes'), ...part(row.kinds.players, 'player change', 'player changes')].join(' and ')
  }

  async function settle(row: WaitingEdits, keep: boolean) {
    dropping = null
    if (await saving.run(() => settleWaiting(row.ids, keep))) onDone(`${count(row.ids.length, 'edit')} ${keep ? (row.ids.length === 1 ? 'was added' : 'were added') : row.ids.length === 1 ? 'was dropped' : 'were dropped'}.`)
  }
</script>

<p>Edits that a removed device made and you had not got yet.</p>
{#each $waiting ?? [] as row (row.device)}
  <div class="adm-card">
    <h3>{count(row.ids.length, 'waiting edit')} from {row.name}</h3>
    <p>{what(row)}; the last one on {dayOf(new Date(row.last))}.</p>
    <div class="settings-actions">
      <button type="button" class="kit-button primary" onclick={() => void settle(row, true)}>Add them</button>
      <button type="button" class="kit-button red" onclick={() => (dropping = row)}>Drop them</button>
    </div>
  </div>
{:else}
  <p>No waiting edits.</p>
{/each}
<NotSaved {saving} />

{#if dropping}
  <ConfirmDialog
    title="Drop them"
    message="The {count(dropping.ids.length, 'waiting edit')} {dropping.ids.length === 1 ? 'is' : 'are'} left out of the group for good."
    confirmLabel="Drop them"
    destructive
    onCancel={() => (dropping = null)}
    onConfirm={() => void settle(dropping!, false)}
  />
{/if}
