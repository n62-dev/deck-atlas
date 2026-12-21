<script lang="ts">
  import { onMount } from 'svelte'
  import { readPasskeys } from '../../db/admin-panel'
  import { db, live } from '../../db/database'
  import { behindTheGroup, freshCode, recoveryCodeIsRight, takeOver } from '../../members-panel'
  import { Attempt } from './attempt.svelte'
  import Choice from './Choice.svelte'
  import NotSaved from './NotSaved.svelte'
  import RecoveryCode from './RecoveryCode.svelte'

  /**
   * A member's device takes the admin role with the recovery code (docs/members-design.md section 3): for when the admin's device and its passkeys are lost. The whole code is pasted or
   * typed, a new code is shown and pasted back, and this device signs the list at a higher term with the recovery key. The lost device is removed afterwards, in the admin panel.
   * The security keys on the list stay unless dropped here, so that a lost key can't lock the group (review F7); a device that hasn't met the group since its newest list is warned (F5).
   */
  const { onDone }: { onDone: (text: string) => void } = $props()

  let typed = $state('')
  let wrong = $state(false)
  let code = $state<string | null>(null)
  let next = $state('')
  const saving = new Attempt()
  const keys = live(() => readPasskeys(db))
  const securityKeys = $derived(($keys ?? []).filter(key => !key.device))
  /** The public keys of the security keys to leave off. */
  let dropped = $state<string[]>([])
  let behind = $state(false)
  onMount(() => void behindTheGroup().then(is => (behind = is)))

  async function check(event: SubmitEvent) {
    event.preventDefault()
    wrong = false
    if (await recoveryCodeIsRight(typed)) ((code = typed), (next = freshCode()))
    else wrong = true
  }

  async function take() {
    let done = false
    if (await saving.run(async () => (done = await takeOver(code!, next, dropped))) && done) onDone('You are the admin now. Remove the lost device in the admin panel.')
    else if (!saving.failed) wrong = true
  }
</script>

{#if code === null}
  <form class="settings-form settings-step" onsubmit={check}>
    <p>If the admin’s device and its passkeys are lost, the recovery code makes this device the admin.</p>
    {#if behind}<div role="alert" class="settings-result problem">This device hasn’t met the group since its newest list. Open the app with the others nearby first, or this may undo what they did since.</div>{/if}
    <label for="recovery-code">Paste or type the whole code</label>
    <div><input id="recovery-code" class="kit-field" bind:value={typed} autocomplete="off" autocapitalize="off" spellcheck="false" aria-invalid={wrong} /></div>
    {#if wrong}<p role="alert" class="settings-problem">That is not the recovery code.</p>{/if}
    <button class="kit-button primary wide" disabled={!typed.trim()}>Continue</button>
  </form>
{:else}
  <RecoveryCode code={next} label="Take over" onUse={() => void take()}>
    <p>This is your new recovery code. The old one stops working. Keep it in your password manager.</p>
    {#if securityKeys.length > 0}
      <p>Security keys stay on the list. Drop a lost one.</p>
      {#each securityKeys as key (key.key)}
        <Choice
          label={key.name}
          options={[{ value: 'keep', label: 'Keep' }, { value: 'drop', label: 'Drop' }]}
          value={dropped.includes(key.key) ? 'drop' : 'keep'}
          onChange={value => (dropped = value === 'drop' ? [...dropped, key.key] : dropped.filter(other => other !== key.key))}
        />
      {/each}
    {/if}
  </RecoveryCode>
{/if}
<NotSaved {saving} />
