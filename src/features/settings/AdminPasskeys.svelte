<script lang="ts">
  import { readPasskeys } from '../../db/admin-panel'
  import { db, live } from '../../db/database'
  import { addPasskey, keyNameTaken, makeDevicePasskey, makeSecurityKey, MAX_KEY_NAME, MAX_PASSKEYS, removePasskey } from '../../members-passkeys'
  import ConfirmDialog from '../../ui/ConfirmDialog.svelte'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'

  /**
   * "Passkeys" in the admin panel (docs/members-design.md section 1): every passkey on the list by name, each with Remove (which asks for one of the listed passkeys, the last one too).
   * To switch kinds, add the other kind, then remove the first. With none, the admin phone's signature alone adds the first. Two are the most.
   */
  const { myName }: { myName: string } = $props()

  const keys = live(() => readPasskeys(db))
  let removing = $state<{ key: string; name: string } | null>(null)
  let naming = $state(false)
  let name = $state('')
  let note = $state('')
  const saving = new Attempt()

  const listed = $derived($keys ?? [])
  const taken = $derived(keyNameTaken(name, listed.map(other => other.name)))
  const full = $derived(listed.length >= MAX_PASSKEYS)

  async function add(made: () => ReturnType<typeof makeDevicePasskey>, said: string) {
    note = ''
    if (await saving.run(async () => addPasskey(await made()))) ((note = `${said} was added.`), (naming = false), (name = ''))
  }

  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (!taken && name.trim()) void add(() => makeSecurityKey(name), name.trim())
  }

  async function remove(key: { key: string; name: string }) {
    removing = null
    note = ''
    if (await saving.run(() => removePasskey(key.key))) note = `${key.name} was removed.`
  }
</script>

{#if note}<div role="status" class="settings-result"><span>{note}</span></div>{/if}
{#if listed.length > 0}
  <p>Any passkey on the list signs an admin action, together with this device. To switch, add the other kind, then remove the first.</p>
  <div class="adm-card">
    {#each listed as passkey (passkey.key)}
      <div class="adm-row">
        <span class="grow"><b>{passkey.name}</b><small>{passkey.device ? 'This device: password manager, fingerprint or PIN' : 'Security key'}</small></span>
        <button type="button" class="kit-button red" onclick={() => (removing = passkey)}>Remove</button>
      </div>
    {/each}
  </div>
{:else}
  <p>Anyone who has this device unlocked, or harmful software on it, can add or remove devices. Your recovery code can undo that.</p>
{/if}

{#if full}
  <p>Two passkeys are the most. Remove one to add another.</p>
{:else if naming}
  <form class="settings-form settings-step" onsubmit={submit}>
    <label for="new-key-name">Name</label>
    <div><input id="new-key-name" class="kit-field" bind:value={name} maxlength={MAX_KEY_NAME} autocomplete="off" placeholder="For example YubiKey A" aria-invalid={taken} /></div>
    <p>The name tells the keys apart in the list, for example when one is lost.</p>
    {#if taken}<p role="alert" class="settings-problem">A key with this name is already listed.</p>{/if}
    <button class="kit-button primary wide" disabled={!name.trim() || taken}>Add a security key</button>
    <button type="button" class="kit-button quiet wide" onclick={() => (naming = false)}>Back</button>
  </form>
{:else}
  <div class="settings-actions">
    {#if !listed.some(passkey => passkey.device)}
      <button type="button" class="kit-button" onclick={() => void add(() => makeDevicePasskey(myName), 'Passkey on this device')}>Add a passkey on this device</button>
    {/if}
    <button type="button" class="kit-button" onclick={() => (naming = true)}>Add a security key</button>
  </div>
{/if}
<NotSaved {saving} />

{#if removing}
  <ConfirmDialog
    title="Remove {removing.name}"
    message="It no longer signs admin actions. Removing it asks for one of the listed passkeys."
    confirmLabel="Remove"
    destructive
    onCancel={() => (removing = null)}
    onConfirm={() => void remove(removing!)}
  />
{/if}
