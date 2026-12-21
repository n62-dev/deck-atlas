<script lang="ts">
  import { readPasskeys } from '../../db/admin-panel'
  import { db, live } from '../../db/database'
  import { freshCode, makeNewCode } from '../../members-panel'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'
  import RecoveryCode from './RecoveryCode.svelte'

  /**
   * "Recovery code" in the admin panel (docs/members-design.md section 3): the admin replaces the code, for instance after it got out; nobody else can. The new code is shown and pasted back
   * before it is put into the list, so that a code in use is never lost, and the old one stops working.
   */
  const { onDone }: { onDone: (text: string) => void } = $props()

  let code = $state<string | null>(null)
  const saving = new Attempt()
  const passkeys = live(() => readPasskeys(db))

  async function use() {
    if (await saving.run(() => makeNewCode(code!))) onDone('The new recovery code is in use.')
  }
</script>

{#if code === null}
  <p>A new code takes the old one’s place, and the old one stops working.{($passkeys ?? []).length > 0 ? ' It needs your passkey.' : ''}</p>
  <p>Devices that are away keep accepting the old code until they meet the group.</p>
  <div class="settings-actions"><button type="button" class="kit-button" onclick={() => (code = freshCode())}>Make a new code</button></div>
{:else}
  <RecoveryCode {code} label="Use this code" onUse={() => void use()}>
    <p>Keep it in your password manager. It is shown once.</p>
  </RecoveryCode>
{/if}
<NotSaved {saving} />
