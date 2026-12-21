<script lang="ts">
  import { onDestroy, onMount } from 'svelte'
  import type { Group } from '../../db/group'
  import { addDevice, devicesOf, groupHasPasskey, newCode, type Adding, type Code } from '../../members-app'
  import type { Status } from '../../members-admin'
  import { Attempt } from './attempt.svelte'
  import CheckCode from './CheckCode.svelte'
  import NotSaved from './NotSaved.svelte'
  import Page from './Page.svelte'
  import Pairing from './Pairing.svelte'
  import QrCode from './QrCode.svelte'

  /**
   * "Add a device" and "Add a server", on the admin's device (docs/members-design.md sections 1 and 4). The two scans as on the new device (a server has no camera, so it joins
   * by text with the check code). Then the admin picks the player (the new device types nothing), and the label that tells a player's devices apart, asked only where the player
   * ends up with two or more, for both; a server has no player and needs its label. The list is signed (with the passkey, if the group has one) and the device is sent the group.
   * A device that was on the list and was away is only caught up.
   */
  const { group, groupName, kind = 'device', onDone }: { group: Group; groupName: string; kind?: 'device' | 'server'; onDone: () => void } = $props()

  const server = $derived(kind === 'server')
  let own = $state<Code>()
  let adding = $state<Adding>()
  let status = $state<Status>()
  let confirmed = $state(false)
  let byText = $state(false)
  /** Either side got the other's code as text, and the check code, once both devices are in the room. */
  let compare = $state(false)
  let check = $state<string>()
  let matched = $state(false)
  let mismatch = $state(false)
  /** The new device's person stopped (the codes differ there). */
  let stopped = $state(false)
  let player = $state('')
  let typing = $state(false)
  let newPlayer = $state('')
  let label = $state('')
  let oldLabel = $state('')
  /** The devices the picked player has already. */
  let existing = $state<{ id: string; label: string }[]>([])
  let lock = $state(false)
  let done = $state(false)
  const saving = new Attempt()

  onMount(() => void newCode().then(code => (own = code)))
  onMount(() => void groupHasPasskey().then(has => (lock = has)))
  onDestroy(() => void adding?.close())

  async function connect(text: string, viaText: boolean): Promise<boolean> {
    const made = own && (await addDevice(own, text, groupName, group.me?.name ?? 'The admin', viaText))
    if (!made) return false
    adding = made
    byText = viaText
    matched = false
    // Together, so that the screen never shows a device that is in the room with the way to compare it still unknown.
    void Promise.all([made.status, made.compare, made.check]).then(([found, comparing, code]) => ((check = code), (compare = comparing), (status = found)))
    void made.confirmed.then(() => (confirmed = true))
    void made.stopped.then(() => ((stopped = true), void made.close()))
    return true
  }

  /** The two people said the codes match: the new device is told the group's name and the admin's. */
  function match() {
    matched = true
    void adding?.matched().catch(() => {})
  }

  async function pick(id: string) {
    typing = false
    player = id
    existing = await devicesOf(id)
  }

  const who = $derived(typing ? newPlayer.trim() : (group.players.find(one => one.id === player)?.name ?? ''))
  /** One device so far: both get a label. Two or more: only the new one. */
  const needsOld = $derived(!server && existing.length === 1)
  const ready = $derived(
    status === 'new' && (server ? label.trim() !== '' : who !== '' && (existing.length === 0 || (label.trim() !== '' && (!needsOld || oldLabel.trim() !== ''))))
  )

  async function add() {
    if (await saving.run(async () => {
      if (status === 'listed') await adding!.catchUp()
      else {
        const relabel = needsOld ? { id: existing[0].id, label: oldLabel.trim() } : undefined
        await adding!.add({ kind, player: typing ? '' : player, newPlayer: typing ? newPlayer.trim() : '', label: server || existing.length ? label.trim() : '', relabel })
      }
    })) done = true
  }
</script>

<Page title={server ? 'Add a server' : 'Add a device'} onBack={onDone}>
  {#if done}
    <div role="status" class="settings-result"><span>The {server ? 'server' : 'device'} is in the group.</span></div>
    <div class="settings-step"><button type="button" class="kit-button primary wide" onclick={onDone}>OK</button></div>
  {:else if mismatch}
    <div role="alert" class="settings-result problem"><b>The check codes differ.</b> Stop here. Nothing was added and nothing was shared.</div>
    <div class="settings-step"><button type="button" class="kit-button primary wide" onclick={onDone}>Close</button></div>
  {:else if stopped}
    <div role="alert" class="settings-result problem"><b>The new device stopped.</b> Nothing was added and nothing was shared.</div>
    <div class="settings-step"><button type="button" class="kit-button primary wide" onclick={onDone}>Close</button></div>
  {:else if !adding}
    <Pairing
      {own}
      textOnly={server}
      hint="Let the new device scan this code, and scan its code. On the new device, open Settings and tap + Group."
      scan="Scan the new device’s code"
      other="The new device’s code"
      onCode={connect}
    />
  {:else if status === 'removed'}
    <div role="alert" class="settings-result problem">This device was taken off the list. It has to join again with new keys.</div>
  {:else if (byText || compare) && !matched}
    <CheckCode code={check} onMatch={match} onMismatch={() => ((mismatch = true), void adding?.stop())} />
  {:else if !status}
    {#if own && !byText}
      <QrCode text={own.text} label="Your code as a QR code" />
      <p>Let the new device scan this code.</p>
    {/if}
    <div class="box"><p role="status">Waiting for the new device…</p></div>
  {:else if !confirmed}
    <div class="box"><p role="status">Waiting for the new device’s person to confirm…</p></div>
  {:else if status === 'listed'}
    <div class="box"><h3>Already in the group</h3><p>This device was away. It only needs to catch up.</p></div>
    <div class="settings-step"><button type="button" class="kit-button primary wide" onclick={() => void add()}>Catch it up</button></div>
  {:else if server}
    <div class="settings-form">
      <label for="server-label">Label</label>
      <div><input id="server-label" class="kit-field" bind:value={label} maxlength="20" autocomplete="off" placeholder="Pi" /></div>
      <p>A server keeps the data in sync. It shows as a green dot on the group’s page, never as a person.</p>
    </div>
    <div class="settings-step"><button type="button" class="kit-button primary wide" disabled={!ready} onclick={() => void add()}>Add{lock ? ' with the lock' : ''}</button></div>
  {:else}
    <h2 class="kit-head">Player</h2>
    <div class="chips" role="group" aria-label="Player">
      {#each group.players as one (one.id)}
        <button type="button" class="kit-chip" aria-pressed={!typing && player === one.id} onclick={() => void pick(one.id)}>{one.name}</button>
      {/each}
      <button type="button" class="kit-chip" aria-pressed={typing} onclick={() => ((typing = true), (existing = []))}>+ New player</button>
    </div>
    {#if typing}
      <div class="settings-form">
        <div><input class="kit-field" bind:value={newPlayer} maxlength="40" autocomplete="off" placeholder="Name" aria-label="New player’s name" /></div>
      </div>
    {/if}
    {#if existing.length}
      <div class="settings-form">
        {#if needsOld}
          <label for="old-label">Label for {who}’s current device</label>
          <div><input id="old-label" class="kit-field" bind:value={oldLabel} maxlength="20" autocomplete="off" placeholder="For example main" /></div>
        {/if}
        <label for="new-label">Label for the new device</label>
        <div><input id="new-label" class="kit-field" bind:value={label} maxlength="20" autocomplete="off" placeholder="For example tablet" /></div>
        <p>{needsOld ? `${who} has a device already, so both are labelled.` : `${who} has ${existing.length} devices already.`} A label tells them apart in the admin panel.</p>
      </div>
    {/if}
    <div class="settings-step"><button type="button" class="kit-button primary wide" disabled={!ready} onclick={() => void add()}>Add{lock ? ' with the lock' : ''}</button></div>
  {/if}
  <NotSaved {saving} />
</Page>

<style>
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
</style>
