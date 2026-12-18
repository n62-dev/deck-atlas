<script lang="ts">
  import { focusFirst } from '../../ui/focus'
  import { startNew } from './add-group'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'

  /**
   * Starting a new group, from Settings' "+", in two steps: its name, then your own. `onStarted` opens its page ("… is ready") when it is
   * the open group; a phone in a group already starts anew with the new one open (et-28). Each step as joining's (et-34): the field, a
   * hint, the main button in the app's blue across the page, and a quiet Back.
   */
  const { onStarted }: { onStarted: () => void } = $props()

  let groupName = $state('')
  let myName = $state('')
  let secondStep = $state(false)
  const saving = new Attempt()

  function next(event: SubmitEvent) {
    event.preventDefault()
    secondStep = true
  }

  async function start(event: SubmitEvent) {
    event.preventDefault()
    let here = false
    if (await saving.run(async () => void (here = await startNew(groupName.trim(), myName.trim())))) if (here) onStarted()
  }
</script>

{#if secondStep}
  <h2>{groupName.trim()}</h2>
  <form class="settings-form settings-step" onsubmit={start} use:focusFirst>
    <label for="first-name">Your name</label>
    <div>
      <input id="first-name" bind:value={myName} maxlength="40" autocomplete="off" placeholder="Wren" />
    </div>
    <p>You are the group’s first player.</p>
    <button class="tap-area settings-button settings-main" disabled={!myName.trim()}>Start</button>
    <button type="button" class="tap-area settings-button settings-quiet" onclick={() => (secondStep = false)}>Back</button>
  </form>
{:else}
  <form class="settings-form settings-step" onsubmit={next} use:focusFirst>
    <label for="group-name">The group’s name</label>
    <div>
      <input id="group-name" bind:value={groupName} maxlength="40" autocomplete="off" placeholder="Friday table" />
    </div>
    <p>Everyone in the group sees it. It can be renamed later.</p>
    <button class="tap-area settings-button settings-main" disabled={!groupName.trim()}>Next</button>
  </form>
{/if}

<NotSaved {saving} />
