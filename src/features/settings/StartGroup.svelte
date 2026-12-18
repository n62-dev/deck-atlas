<script lang="ts">
  import { focusFirst } from '../../ui/focus'
  import { startNew } from './add-group'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'

  /**
   * Starting a new group, from Settings' "+", in two steps: its name, then your own. `onStarted` opens its page ("… is ready") when it is
   * the open group; a phone in a group already starts anew with the new one open (et-28). Each step as joining's (et-34): the field, a
   * hint, the main button in the app's blue across the page, and a quiet Back. Start acts once, as End turn and Merge for good do: every tap
   * would make a group of its own, with a key of its own (E4-1).
   */
  const { onStarted }: { onStarted: () => void } = $props()

  let groupName = $state('')
  let myName = $state('')
  let secondStep = $state(false)
  const saving = new Attempt()
  /** From the first tap on Start until it failed or the group's page opens; after a new start for the new group it stays. */
  let starting = $state(false)

  function next(event: SubmitEvent) {
    event.preventDefault()
    secondStep = true
  }

  async function start(event: SubmitEvent) {
    event.preventDefault()
    if (starting) return
    starting = true
    let here = false
    const started = await saving.run(async () => void (here = await startNew(groupName.trim(), myName.trim())))
    starting = started && !here
    if (started && here) onStarted()
  }
</script>

{#if secondStep}
  <h2 class="kit-head">{groupName.trim()}</h2>
  <form class="settings-form settings-step" onsubmit={start} use:focusFirst>
    <label for="first-name">Your name</label>
    <div>
      <input id="first-name" class="kit-field" bind:value={myName} maxlength="40" autocomplete="off" placeholder="Wren" />
    </div>
    <p>You are the group’s first player.</p>
    <button class="kit-button primary wide" disabled={!myName.trim() || starting}>Start</button>
    <button type="button" class="kit-button quiet wide" onclick={() => (secondStep = false)}>Back</button>
  </form>
{:else}
  <form class="settings-form settings-step" onsubmit={next} use:focusFirst>
    <label for="group-name">The group’s name</label>
    <div>
      <input id="group-name" class="kit-field" bind:value={groupName} maxlength="40" autocomplete="off" placeholder="Friday table" />
    </div>
    <p>Everyone in the group sees it. It can be renamed later.</p>
    <button class="kit-button primary wide" disabled={!groupName.trim()}>Next</button>
  </form>
{/if}

<NotSaved {saving} />
