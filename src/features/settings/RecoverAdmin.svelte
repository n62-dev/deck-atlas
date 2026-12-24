<script lang="ts">
  import { onMount } from 'svelte'
  import { readPasskeys } from '../../db/admin-panel'
  import { db, live } from '../../db/database'
  import { behindTheGroup, freshCode, recoveryCodeIsRight, removedToBringBack, takeOver } from '../../members-panel'
  import { Attempt } from './attempt.svelte'
  import { ADMIN_LOST } from './admin-guide'
  import Choice from './Choice.svelte'
  import GuideSteps from './GuideSteps.svelte'
  import NotSaved from './NotSaved.svelte'
  import RecoveryCode from './RecoveryCode.svelte'

  /**
   * A member's device takes the admin role with the recovery code (docs/members-design.md section 3): for when the admin's device and its passkeys are lost. The whole code is pasted or
   * typed, a new code is shown and pasted back, and this device signs the list at a higher term with the recovery key. The lost device is removed afterwards, in the admin panel.
   * The security keys on the list stay unless dropped here, so that a lost key can't lock the group (review F7); a device that hasn't met the group since its newest list is warned (F5).
   * A removed device stays removed unless "Bring back" is chosen here (re-review N1).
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
  let removed = $state<{ id: string; name: string }[]>([])
  /** The ids of the removed devices to bring back: none unless chosen. */
  let bring = $state<string[]>([])
  onMount(() => {
    void behindTheGroup().then(is => (behind = is))
    void removedToBringBack().then(found => (removed = found))
  })

  async function check(event: SubmitEvent) {
    event.preventDefault()
    wrong = false
    if (await recoveryCodeIsRight(typed)) ((code = typed), (next = freshCode()))
    else wrong = true
  }

  async function take() {
    let done = false
    if (await saving.run(async () => (done = await takeOver(code!, next, dropped, bring))) && done) onDone('You are the admin now. Remove the lost device in the admin panel.')
    else if (!saving.failed) wrong = true
  }
</script>

{#if code === null}
  <h2 class="kit-head">The admin’s phone is lost</h2>
  <GuideSteps steps={ADMIN_LOST} />
  <form class="settings-form settings-step" onsubmit={check}>
    {#if behind}<div role="alert" class="settings-result problem">This device hasn’t met the group since its newest list. Open the app with the others nearby first, or this may undo what they did since.</div>{/if}
    <label for="recovery-code">Recovery code</label>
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
    {#if removed.length > 0}
      <p>Removed devices stay removed. Bring back one only if it was taken off by mistake.</p>
      {#each removed as device (device.id)}
        <Choice
          label={device.name}
          options={[{ value: 'stay', label: 'Stay removed' }, { value: 'back', label: 'Bring back' }]}
          value={bring.includes(device.id) ? 'back' : 'stay'}
          onChange={value => (bring = value === 'back' ? [...bring, device.id] : bring.filter(other => other !== device.id))}
        />
      {/each}
    {/if}
  </RecoveryCode>
{/if}
<NotSaved {saving} />
