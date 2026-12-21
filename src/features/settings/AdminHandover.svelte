<script lang="ts">
  import { readDevices, readPasskeys, type DeviceRow } from '../../db/admin-panel'
  import { db, live } from '../../db/database'
  import { handOver } from '../../members-panel'
  import ConfirmDialog from '../../ui/ConfirmDialog.svelte'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'

  /**
   * "Hand over" in the admin panel (docs/members-design.md sections 1 and 3): another device of the group becomes the admin, signed with the passkey. This device stays as a member.
   * The security keys go on with the new admin, this device's own passkey does not (it lives here). The new admin's device writes the group record again by itself.
   */
  const { onHandedOver }: { onHandedOver: () => void } = $props()

  const devices = live(() => readDevices(db))
  const passkeys = live(() => readPasskeys(db))
  /** What the new admin gets of the passkeys, said only where there is one. */
  const keysLine = $derived.by(() => {
    const [device, security] = [($passkeys ?? []).some(key => key.device), ($passkeys ?? []).some(key => !key.device)]
    return security && device ? ' The security keys go on with them; this device’s own passkey does not.' : security ? ' The security keys go on with them.' : device ? ' This device’s own passkey does not go on with them.' : ''
  })
  let picked = $state<DeviceRow | null>(null)
  const saving = new Attempt()
  const others = $derived(($devices ?? []).filter(device => !device.own && !device.server))

  async function hand(device: DeviceRow) {
    picked = null
    if (await saving.run(() => handOver(device.id))) onHandedOver()
  }
</script>

<p>Another device becomes the admin, and this one stays a member.</p>
<p>Devices that are away keep accepting the old admin until they meet the group.</p>
<div class="adm-card">
  {#each others as device (device.id)}
    <div class="adm-row">
      <span class="grow"><b>{device.label ? `${device.name} · ${device.label}` : device.name}</b></span>
      <button type="button" class="kit-button" onclick={() => (picked = device)}>Hand over</button>
    </div>
  {:else}
    <p>There is no other device yet.</p>
  {/each}
</div>
<NotSaved {saving} />

{#if picked}
  <ConfirmDialog
    title="Hand over to {picked.name}"
    message="{picked.name} becomes the admin and you a member.{keysLine}"
    confirmLabel="Hand over"
    destructive
    onCancel={() => (picked = null)}
    onConfirm={() => void hand(picked!)}
  />
{/if}
