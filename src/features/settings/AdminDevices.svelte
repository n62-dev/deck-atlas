<script lang="ts">
  import { readDevices, type DeviceRow } from '../../db/admin-panel'
  import { db, live } from '../../db/database'
  import { removeDevices } from '../../members-panel'
  import ConfirmDialog from '../../ui/ConfirmDialog.svelte'
  import { dayOf } from '../../ui/when'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'

  /**
   * "Devices" in the admin panel: every device of the group, here and only here (docs/members-design.md sections 1 and 4). A label shows only for a player with two or more
   * devices; a server says so; a device still away after the door of the old room closed says "Away since <date>". Remove is a Fresh start of today's data without it.
   */
  const { onDone }: { onDone: (text: string) => void } = $props()

  const devices = live(() => readDevices(db))
  let removing = $state<DeviceRow | null>(null)
  const saving = new Attempt()
  const named = (device: DeviceRow) => (device.label ? `${device.name} · ${device.label}` : device.name)

  async function remove(device: DeviceRow) {
    removing = null
    if (await saving.run(() => removeDevices([device.id]))) onDone(`${named(device)} was removed.`)
  }
</script>

<p>Every device of the group is listed here.</p>
<div class="adm-card">
  {#each $devices ?? [] as device (device.id)}
    <div class="adm-row">
      <span class="grow">
        <b>{named(device)}</b>
        <small>{device.own ? 'This device' : device.server ? 'Server' : 'Device'}{#if device.awaySince !== null} · Away since {dayOf(new Date(device.awaySince))}{/if}</small>
      </span>
      {#if !device.own}<button type="button" class="kit-button red" onclick={() => (removing = device)}>Remove</button>{/if}
    </div>
  {/each}
</div>
{#if $devices?.some(device => device.awaySince !== null)}
  <p>A device that is away scans in with you, or gets a file made after the removal.</p>
{/if}
<NotSaved {saving} />

{#if removing}
  <ConfirmDialog
    title="Remove {named(removing)}"
    message="Games, decks and players stay. Everyone else gets a new group secret."
    confirmLabel="Remove"
    destructive
    onCancel={() => (removing = null)}
    onConfirm={() => void remove(removing!)}
  />
{/if}
