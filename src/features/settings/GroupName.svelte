<script lang="ts">
  import { untrack } from 'svelte'
  import { db } from '../../db/database'
  import { renameGroup } from '../../db/group'
  import { closeOnBack } from '../../ui/close-on-back'
  import { focusFirst } from '../../ui/focus'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'

  /**
   * Renaming the group, under its name at the top of its page, opened by the icon after the name: everyone may rename it, and the newest
   * name wins. Back closes it as Cancel does.
   */
  const { name, onClose }: { name: string; onClose: () => void } = $props()

  const saving = new Attempt()
  // The name as it was when the form opened; a rename arriving meanwhile doesn't overwrite what is being typed.
  let newName = $state(untrack(() => name))
  $effect(() => closeOnBack(onClose))

  async function rename(event: SubmitEvent) {
    event.preventDefault()
    if (await saving.run(() => renameGroup(db, newName.trim()))) onClose()
  }
</script>

<form class="settings-form" onsubmit={rename} use:focusFirst>
  <label for="new-group-name">The group’s name</label>
  <div>
    <input id="new-group-name" bind:value={newName} maxlength="40" autocomplete="off" />
    <button class="tap-area settings-button" disabled={!newName.trim()}>Save</button>
    <button type="button" class="tap-area settings-button" onclick={onClose}>Cancel</button>
  </div>
  <p>Others see it once they share with this phone.</p>
</form>
<NotSaved {saving} />
