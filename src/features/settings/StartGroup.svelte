<script lang="ts">
  import { focusFirst } from '../../ui/focus'
  import { startNew } from './add-group'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'

  /**
   * Starting a new group, from Settings' "+", in two steps: its name, then your own. `onStarted` opens its page ("… is ready") when it is
   * the open group; a phone in a group already starts anew with the new one open (et-28).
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
  <form class="settings-form" onsubmit={start} use:focusFirst>
    <label for="first-name">Your name</label>
    <div>
      <input id="first-name" bind:value={myName} maxlength="40" autocomplete="off" placeholder="Wren" />
      <button class="tap-area settings-button" disabled={!myName.trim()}>Start</button>
    </div>
  </form>
  <button type="button" class="tap-area settings-button" onclick={() => (secondStep = false)}>Back</button>
{:else}
  <form class="settings-form" onsubmit={next} use:focusFirst>
    <label for="group-name">The group’s name</label>
    <div>
      <input id="group-name" bind:value={groupName} maxlength="40" autocomplete="off" placeholder="Friday table" />
      <button class="tap-area settings-button" disabled={!groupName.trim()}>Next</button>
    </div>
  </form>
{/if}

<NotSaved {saving} />
