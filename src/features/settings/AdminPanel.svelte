<script lang="ts">
  import { onMount } from 'svelte'
  import { count } from './count'
  import { readBinnedGames } from '../../db/game-admin'
  import { readDevices, readPasskeys } from '../../db/admin-panel'
  import { db, live } from '../../db/database'
  import { readGroup } from '../../db/group'
  import { closeOnBack } from '../../ui/close-on-back'
  import { holdUpdates } from '../../ui/hold-updates'
  import AddDevice from './AddDevice.svelte'
  import AdminCode from './AdminCode.svelte'
  import AdminDevices from './AdminDevices.svelte'
  import AdminFresh from './AdminFresh.svelte'
  import AdminGames from './AdminGames.svelte'
  import AdminHandover from './AdminHandover.svelte'
  import AdminPasskeys from './AdminPasskeys.svelte'
  import Page from './Page.svelte'
  import PageRow from './PageRow.svelte'
  import RecoverAdmin from './RecoverAdmin.svelte'
  import './members.css'

  /**
   * The admin panel, one tap from the group's page and only on the admin's device (docs/members-design.md sections 1, 4 and 5): add a device, the devices (remove one),
   * passkeys, deleted games, Fresh start, hand over and the recovery code. Each opens in place and Back (and Android's back) closes it; what was done shows once, in a box,
   * until the panel is left (a device added shows in a toast, as on the group's page). A red line says when there is no passkey. On a member's device the same page is only the way to take over with the recovery code.
   */
  const { onBack, onToast }: { onBack: () => void; onToast: (text: string) => void } = $props()
  // A new version of the app waits until the panel is left (a reload would end what is open in it: adding, handing over, the recovery code).
  onMount(() => holdUpdates())

  type View = 'add' | 'server' | 'devices' | 'passkeys' | 'games' | 'fresh' | 'handover' | 'code'
  const TITLES: Record<View, string> = {
    add: 'Add a device', server: 'Add a server', devices: 'Devices', passkeys: 'Passkeys', games: 'Deleted games', fresh: 'Fresh start', handover: 'Hand over', code: 'Recovery code',
  }

  let view = $state<View | null>(null)
  let note = $state('')
  const group = live(() => readGroup(db))
  const devices = live(() => readDevices(db))
  const passkeys = live(() => readPasskeys(db))
  const binned = live(() => readBinnedGames(db))

  // Android's back and Safari's swipe close the open view before they leave the panel.
  $effect(() => (view === null ? undefined : closeOnBack(() => (view = null))))
  // What was done shows once, on the panel's first page: opening another page lets go of it.
  $effect(() => void (view !== null && (note = '')))
  const done = (text: string) => ((note = text), (view = null))
</script>

{#if $group?.admin && (view === 'add' || view === 'server')}
  <!-- A page of its own, with its own top bar. -->
  <AddDevice group={$group} groupName={$group.name ?? ''} kind={view === 'server' ? 'server' : 'device'} onDone={text => ((view = null), text && onToast(text))} />
{:else if $group}
  {@const { admin, me } = $group}
  <Page title={admin ? (view ? TITLES[view] : 'Admin') : 'Admin recovery'} onBack={view ? () => (view = null) : onBack}>
    {#if !admin}
      <RecoverAdmin onDone={text => (note = text)} />
    {:else if view === 'devices'}
      <AdminDevices onDone={done} />
    {:else if view === 'passkeys'}
      <AdminPasskeys myName={me?.name ?? 'Admin'} />
    {:else if view === 'games'}
      <AdminGames />
    {:else if view === 'fresh'}
      <AdminFresh onDone={done} />
    {:else if view === 'handover'}
      <AdminHandover onHandedOver={onBack} />
    {:else if view === 'code'}
      <AdminCode onDone={done} />
    {/if}

    {#if admin && view === null}
      {#if note}<div role="status" class="settings-result"><span>{note}</span></div>{/if}
      {#if $passkeys?.length === 0}
        <div class="red-line">Admin actions: no passkey</div>
        <button type="button" class="kit-button primary" onclick={() => (view = 'passkeys')}>Add a passkey</button>
      {/if}
      <ul class="rows">
        <PageRow label="Add a device" onOpen={() => (view = 'add')} />
        <PageRow label="Add a server" onOpen={() => (view = 'server')} />
        <PageRow label="Devices" value={count($devices?.length ?? 0, 'device')} onOpen={() => (view = 'devices')} />
        <PageRow label="Passkeys" value={$passkeys?.length ? count($passkeys.length, 'passkey') : 'none'} onOpen={() => (view = 'passkeys')} />
        <PageRow label="Deleted games" value={String($binned?.length ?? 0)} onOpen={() => (view = 'games')} />
        <PageRow label="Fresh start" onOpen={() => (view = 'fresh')} />
        <PageRow label="Hand over" onOpen={() => (view = 'handover')} />
        <PageRow label="Recovery code" onOpen={() => (view = 'code')} />
      </ul>
    {:else if !admin && note}
      <div role="status" class="settings-result"><span>{note}</span></div>
    {/if}
  </Page>
{/if}

<style>
  .rows {
    margin-top: 0.75rem;
  }
</style>
