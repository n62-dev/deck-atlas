<script lang="ts">
  import { onDestroy, onMount } from 'svelte'
  import { focusFirst } from '../../ui/focus'
  import { joinGroup, newCode, type Code, type Joining } from '../../members-app'
  import type { Intro } from '../../sync/joining-room'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'
  import { startAnew } from './next-start'

  /**
   * Joining a group by the two codes, as text (docs/members-design.md section 4; M6a, M6b adds the QR codes). This device shows its own code and takes the admin's;
   * both work out the same check code, which the two people compare out loud before the admin goes on. Then the group and its admin are shown, and a tap on "Join"
   * lets the admin's device send the group. This device types nothing about itself: the admin picks its player.
   */

  let own = $state<Code>()
  let typed = $state('')
  let wrong = $state(false)
  let joining = $state<Joining>()
  let intro = $state<Intro>()
  let failed = $state(false)
  let confirming = $state(false)
  const saving = new Attempt()

  onMount(() => void newCode().then(code => (own = code)))
  onDestroy(() => void joining?.close())

  async function next(event: SubmitEvent) {
    event.preventDefault()
    wrong = failed = false
    const made = own && (await joinGroup(own, typed))
    if (!made) return void (wrong = true)
    joining = made
    void made.intro.then(found => (intro = found))
  }

  async function join() {
    confirming = true
    if (await saving.run(async () => void (failed = !(await joining!.confirm())))) {
      if (!failed) startAnew({ page: 'group' })
    }
    confirming = false
  }
</script>

{#if joining}
  <div class="settings-form settings-step">
    <p>Check code</p>
    <p role="status" class="code"><strong>{joining.check}</strong></p>
    <p>Read it out to the admin. It has to be the same on the admin’s device.</p>
    {#if intro}
      <h2 class="kit-head">{intro.groupName}</h2>
      <p>The admin is {intro.adminName}.</p>
      <button class="kit-button primary wide" disabled={confirming} onclick={() => void join()}>Join {intro.groupName}</button>
    {:else}
      <p role="status">Waiting for the admin’s device…</p>
    {/if}
    {#if failed}<p role="alert" class="settings-problem">That didn’t work. Go back and start again.</p>{/if}
  </div>
{:else}
  <form class="settings-form settings-step" onsubmit={next} use:focusFirst>
    <label for="own-code">Your code</label>
    <div>
      <input id="own-code" class="kit-field" readonly value={own?.text ?? ''} aria-label="Your code" />
    </div>
    <p>Send it to the admin, who types it in “Add a device”.</p>
    <label for="admin-code">The admin’s code</label>
    <div>
      <input id="admin-code" class="kit-field" bind:value={typed} autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste the admin’s code" />
    </div>
    {#if wrong}<p role="alert" class="settings-problem">That isn’t a code.</p>{/if}
    <button class="kit-button primary wide" disabled={!typed.trim() || !own}>Continue</button>
  </form>
{/if}

<NotSaved {saving} />

<style>
  .code {
    font-size: 1.25rem;
    letter-spacing: 0.04em;
  }
</style>
