<script lang="ts">
  import { db } from '../../db/database'
  import { renameGroup } from '../../db/group'
  import { closeOnBack } from '../../ui/close-on-back'
  import { focusFirst } from '../../ui/focus'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'

  /**
   * The group's name at the top of its settings, with Rename: everyone may rename it, and the newest name wins. Right after the group has
   * started on this phone, also what to do next.
   */
  interface Props {
    name: string
    started: boolean
    onAddDecks: () => void
    onInvite: () => void
  }

  const { name, started, onAddDecks, onInvite }: Props = $props()

  const saving = new Attempt()
  let renaming = $state(false)
  let newName = $state('')
  // Back closes the form as Cancel does.
  $effect(() => (renaming ? closeOnBack(() => (renaming = false)) : undefined))

  async function rename(event: SubmitEvent) {
    event.preventDefault()
    if (await saving.run(() => renameGroup(db, newName.trim()))) renaming = false
  }
</script>

<h2>{started ? `${name} is ready` : name}</h2>
{#if started}
  <div class="mt-3 flex flex-wrap gap-2">
    <button type="button" class="tap-area settings-button" onclick={onAddDecks}>Add your decks</button>
    <button type="button" class="tap-area settings-button" onclick={onInvite}>Invite the others</button>
  </div>
{/if}
{#if renaming}
  <form class="settings-form" onsubmit={rename} use:focusFirst>
    <label for="new-group-name">The group’s name</label>
    <div>
      <input id="new-group-name" bind:value={newName} maxlength="40" autocomplete="off" />
      <button class="tap-area settings-button" disabled={!newName.trim()}>Save</button>
      <button type="button" class="tap-area settings-button" onclick={() => (renaming = false)}>Cancel</button>
    </div>
    <p>Others see it once they share with this phone.</p>
  </form>
{:else}
  <button type="button" class="tap-area settings-button mt-3" onclick={() => ((newName = name), (renaming = true))}>Rename</button>
{/if}
<NotSaved {saving} />
