<script lang="ts">
  import { readDevices, readRemoved, type DeviceRow } from '../../db/admin-panel'
  import { db, live } from '../../db/database'
  import { removeDevices } from '../../members-panel'
  import ConfirmDialog from '../../ui/ConfirmDialog.svelte'
  import Fold from '../../ui/Fold.svelte'
  import { dayOf } from '../../ui/when'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'

  /**
   * "Devices" in the admin panel: every device of the group, here and only here (docs/members-design.md sections 1 and 4). A label shows only for a player with two or more
   * devices; a server says so; a device still away after the door of the old room closed says "Away since <date>", and one that was added but never got the group says so. Remove is a Fresh start of today's data without it.
   * At the end, folded, the devices that were removed, by name and day (Norman, 2026-12-24).
   */
  const { onDone }: { onDone: (text: string) => void } = $props()

  const devices = live(() => readDevices(db))
  const removed = live(() => readRemoved(db))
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
        <small>{device.own ? 'This device' : device.server ? 'Server' : 'Device'}{device.awaySince === null ? '' : ` · Away since ${dayOf(new Date(device.awaySince))}`}{device.noGroup ? ' · Didn’t get the group' : ''}</small>
      </span>
      {#if !device.own}<button type="button" class="kit-button red" onclick={() => (removing = device)}>Remove</button>{/if}
    </div>
  {/each}
</div>
{#if $devices?.some(device => device.awaySince !== null)}
  <p>A device that is away scans in with you, or gets a file made after the removal.</p>
{/if}
<NotSaved {saving} />
{#if $removed?.length}
  <Fold label="Removed" count={$removed.length}>
    {#each $removed as device (device.id)}
      <p class="gone">{device.name}, removed {dayOf(new Date(device.at))}</p>
    {/each}
  </Fold>
{/if}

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

<style>
  .gone {
    padding: 6px 8px;
    color: var(--soft);
    font-size: 14px;
  }
</style>
