<script lang="ts">
  import { freshCode, recoveryCodeIsRight, takeOver } from '../../members-panel'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'
  import RecoveryCode from './RecoveryCode.svelte'

  /**
   * A member's device takes the admin role with the recovery code (docs/members-design.md section 3): for when the admin's device and its passkeys are lost. The whole code is pasted or
   * typed, a new code is shown and pasted back, and this device signs the list at a higher term with the recovery key. The lost device is removed afterwards, in the admin panel.
   */
  const { onDone }: { onDone: (text: string) => void } = $props()

  let typed = $state('')
  let wrong = $state(false)
  let code = $state<string | null>(null)
  let next = $state('')
  const saving = new Attempt()

  async function check(event: SubmitEvent) {
    event.preventDefault()
    wrong = false
    if (await recoveryCodeIsRight(typed)) ((code = typed), (next = freshCode()))
    else wrong = true
  }

  async function take() {
    let done = false
    if (await saving.run(async () => (done = await takeOver(code!, next))) && done) onDone('You are the admin now. Remove the lost device in the admin panel.')
    else if (!saving.failed) wrong = true
  }
</script>

{#if code === null}
  <form class="settings-form settings-step" onsubmit={check}>
    <p>If the admin’s device and its passkeys are lost, the recovery code makes this device the admin.</p>
    <label for="recovery-code">Paste or type the whole code</label>
    <div><input id="recovery-code" class="kit-field" bind:value={typed} autocomplete="off" autocapitalize="off" spellcheck="false" aria-invalid={wrong} /></div>
    {#if wrong}<p role="alert" class="settings-problem">That is not the recovery code.</p>{/if}
    <button class="kit-button primary wide" disabled={!typed.trim()}>Continue</button>
  </form>
{:else}
  <RecoveryCode code={next} label="Take over" onUse={() => void take()}>
    <p>This is your new recovery code. The old one stops working. Keep it in your password manager.</p>
  </RecoveryCode>
{/if}
<NotSaved {saving} />
