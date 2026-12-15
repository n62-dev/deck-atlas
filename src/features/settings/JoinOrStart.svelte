<script lang="ts">
  import { db } from '../../db/database'
  import { joinGroup, startGroup } from '../../db/group'
  import { newKey, readKey } from '../../sync/group-key'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'

  let typedKey = $state('')
  let name = $state('')
  let wrongKey = $state(false)
  const saving = new Attempt()

  async function join(event: SubmitEvent) {
    event.preventDefault()
    const key = await readKey(typedKey)
    wrongKey = key === null
    if (key === null) return
    if (await saving.run(() => joinGroup(db, key))) keepData()
  }

  async function start(event: SubmitEvent) {
    event.preventDefault()
    if (await saving.run(async () => startGroup(db, await newKey(), name.trim()))) keepData()
  }

  /** Asks the browser not to delete the data when space runs out. */
  function keepData() {
    void navigator.storage?.persist?.()
  }
</script>

<form class="settings-form" onsubmit={join}>
  <label for="group-key">Join your group</label>
  <p>Ask someone in the group for the key. It is in their Settings.</p>
  <div>
    <input id="group-key" bind:value={typedKey} autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Group key" />
    <button class="settings-button" disabled={!typedKey.trim()}>Join</button>
  </div>
  {#if wrongKey}
    <p role="alert" class="settings-problem">This isn’t a complete key, or it has a typo.</p>
  {/if}
</form>

<form class="settings-form" onsubmit={start}>
  <label for="first-name">Or start a new group</label>
  <p>Only one person does this, once. Everyone else joins.</p>
  <div>
    <input id="first-name" bind:value={name} maxlength="40" autocomplete="off" placeholder="Your name" />
    <button class="settings-button" disabled={!name.trim()}>Start</button>
  </div>
</form>

<NotSaved {saving} />
