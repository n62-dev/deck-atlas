<script lang="ts">
  import { onDestroy, onMount } from 'svelte'
  import type { Group } from '../../db/group'
  import { addDevice, devicesOf, groupHasPasskey, newCode, type Adding, type Code } from '../../members-app'
  import type { Status } from '../../members-admin'
  import { Attempt } from './attempt.svelte'
  import CheckCode from './CheckCode.svelte'
  import NotSaved from './NotSaved.svelte'
  import OtherVersion from './OtherVersion.svelte'
  import Page from './Page.svelte'
  import Pairing from './Pairing.svelte'
  import QrCode from './QrCode.svelte'
  import Step from './Step.svelte'
  import { holdUpdates } from '../../ui/hold-updates'
  import { keepScreenOn } from '../../ui/wake-lock'

  /**
   * "Add a device" and "Add a server", on the admin's device (docs/members-design.md sections 1 and 4). The two scans as on the new device (a server has no camera, so it joins
   * by text with the check code). Then the admin picks the player (the new device types nothing), and the label that tells a player's devices apart, asked only where the player
   * ends up with two or more, for both; a server has no player and needs its label. The list is signed (with the passkey, if the group has one) and the device is sent the group.
   * A device that was on the list and was away is only caught up. Three steps with the camera (docs/ui-kit.md, "Step label"): 1 scan the new device (`Pairing.svelte`), 2 wait while it scans
   * this device's code, 3 pick the player and add. Cancel at steps 2 and 3 stops the joining (the new device is told) and goes back to step 1; none of it in text mode.
   */
  const { group, groupName, kind = 'device', onDone }: { group: Group; groupName: string; kind?: 'device' | 'server'; onDone: () => void } = $props()

  /** How long the admin waits for the new device's person before the screen says it may have stopped, in milliseconds. */
  const WAITS = 60_000
  const server = $derived(kind === 'server')
  let own = $state<Code>()
  // Raw: `cancel` and the promises below compare it with the joining they were made for.
  let adding = $state.raw<Adding>()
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
  /** The room's time is up (not the new device's doing): the screen says so, and starts again. */
  let expired = $state(false)
  /** The new device runs another protocol version: which of the two is the older one. */
  let outdated = $state<'this' | 'other'>()
  let player = $state('')
  let typing = $state(false)
  let newPlayer = $state('')
  let label = $state('')
  let oldLabel = $state('')
  /** The devices the picked player has already. */
  let existing = $state<{ id: string; label: string; own: boolean }[]>([])
  /** The player's old devices to take off the list in the same step. */
  let removing = $state<string[]>([])
  let lock = $state(false)
  let done = $state(false)
  const saving = new Attempt()
  /** The new device has not answered for a while after the check: it may have stopped (round 2 tester, r2-7). */
  let late = $state(false)
  /** Step labels: with the camera only, never in text mode. */
  const steps = $derived(!byText && !compare)
  const waiting = $derived(status !== undefined && status !== 'removed' && !confirmed && ((!byText && !compare) || matched))
  $effect(() => {
    late = false
    if (!waiting) return
    const timer = setTimeout(() => (late = true), WAITS)
    return () => clearTimeout(timer)
  })

  const makeCode = () => void newCode().then(code => (own = code))
  onMount(makeCode)
  onMount(() => void groupHasPasskey().then(has => (lock = has)))
  onDestroy(() => void adding?.close())
  // The screen stays on while the two devices find each other and the admin picks: a phone that locks drops out of the room.
  onMount(() => keepScreenOn())
  // A new version of the app waits until the adding is over (a reload would end it).
  onMount(() => holdUpdates())

  /** The room is being opened: a second tap, or the scanner seeing the code again, starts nothing. */
  let connecting = false

  async function connect(text: string, viaText: boolean): Promise<boolean> {
    if (connecting || adding) return true
    connecting = true
    const made = await (own ? addDevice(own, text, groupName, group.me?.name ?? 'The admin', viaText) : Promise.resolve(null)).finally(() => (connecting = false))
    if (!made) return false
    adding = made
    byText = viaText
    matched = false
    // Together, so that the screen never shows a device that is in the room with the way to compare it still unknown.
    void Promise.all([made.status, made.compare, made.check]).then(([found, comparing, code]) => ((check = code), (compare = comparing), (status = found)))
    void made.confirmed.then(() => adding === made && (confirmed = true))
    void made.stopped.then(() => adding === made && ((stopped = true), void made.close()))
    void made.expired.then(() => adding === made && ((expired = true), void made.close()))
    void made.outdated.then(older => adding === made && (outdated = older))
    return true
  }

  /** The two people said the codes match: the new device is told the group's name and the admin's. */
  function match() {
    matched = true
    void adding?.matched().catch(() => {})
  }

  /** Cancel at step 2 or 3: the new device is told and the room is left, then step 1 again with a new code of its own. */
  function cancel() {
    const old = adding
    void old
      ?.stop()
      .catch(() => {})
      .finally(() => void old.close().catch(() => {}))
    adding = status = check = undefined
    confirmed = byText = compare = matched = late = expired = false
    player = newPlayer = label = oldLabel = ''
    typing = false
    existing = removing = []
    own = undefined
    makeCode()
  }

  async function pick(id: string) {
    typing = false
    player = id
    removing = []
    existing = []
    const found = await devicesOf(id)
    // A late answer for a player that is no longer picked is dropped (re-review N3).
    if (!typing && player === id) existing = found
  }

  function toggle(id: string) {
    removing = removing.includes(id) ? removing.filter(one => one !== id) : [...removing, id]
  }

  const who = $derived(typing ? newPlayer.trim() : (group.players.find(one => one.id === player)?.name ?? ''))
  /** The devices that stay. */
  const staying = $derived(existing.filter(one => !removing.includes(one.id)))
  /** One device stays: both get a label. Two or more: only the new one. None: no label. */
  const needsOld = $derived(!server && staying.length === 1)
  const ready = $derived(
    status === 'new' && (server ? label.trim() !== '' : who !== '' && (staying.length === 0 || (label.trim() !== '' && (!needsOld || oldLabel.trim() !== ''))))
  )

  /** The player is fixed once the device is on the list for them (a failed welcome or removal): asking again with another pick is refused (bug hunt J3). */
  const locked = $derived(saving.working || saving.undelivered || saving.removalLeft)

  /** One add at a time (bug hunt J2): a second tap while it runs would sign twice, ask for the lock twice, or make a second new player. */
  async function add() {
    if (saving.working) return
    if (await saving.run(async () => {
      if (status === 'listed') await adding!.catchUp()
      else {
        const relabel = needsOld ? { id: staying[0].id, label: oldLabel.trim() } : undefined
        await adding!.add({ kind, player: typing ? '' : player, newPlayer: typing ? newPlayer.trim() : '', label: server || staying.length ? label.trim() : '', relabel, remove: removing.length ? removing : undefined })
      }
    })) done = true
  }
</script>

{#snippet cancelButton()}
  <div class="settings-step"><button type="button" class="kit-button quiet wide" disabled={saving.working} onclick={cancel}>Cancel</button></div>
{/snippet}

<!-- Back does nothing while an add runs (bug hunt J6): leaving would close the room under it. -->
<Page title={server ? 'Add a server' : 'Add a device'} onBack={() => saving.working || onDone()}>
  <!-- A stop that comes after the welcome (within the room's stay) still means the device did not get it (bug hunt J4). -->
  {#if done && !stopped}
    <div role="status" class="settings-result"><span>The {server ? 'server' : 'device'} is in the group.</span></div>
    <div class="settings-step"><button type="button" class="kit-button primary wide" onclick={onDone}>OK</button></div>
  {:else if outdated}
    <OtherVersion older={outdated} />
    <div class="settings-step"><button type="button" class="kit-button primary wide" onclick={onDone}>Close</button></div>
  {:else if mismatch}
    <div role="alert" class="settings-result problem"><b>The check codes differ.</b> Stop here. Nothing was added and nothing was shared.</div>
    <div class="settings-step"><button type="button" class="kit-button primary wide" onclick={onDone}>Close</button></div>
  {:else if expired}
    <div role="alert" class="settings-result problem"><b>Time is up.</b> Start again.</div>
    <div class="settings-step"><button type="button" class="kit-button primary wide" onclick={cancel}>Start again</button></div>
  {:else if stopped}
    <div role="alert" class="settings-result problem"><b>The new device stopped.</b>{saving.undelivered || done ? ' It is on the list but didn’t get the group. Remove it in the admin panel.' : ' Nothing was added and nothing was shared.'}</div>
    <div class="settings-step"><button type="button" class="kit-button primary wide" onclick={onDone}>Close</button></div>
  {:else if !adding}
    <Pairing
      {own}
      textOnly={server}
      first
      scan="Scan the device first"
      other="The new device’s code"
      onCode={connect}
    />
  {:else if (byText || compare) && !matched}
    <CheckCode code={check} waiting="Waiting for the new device…" onCancel={cancel} onMatch={match} onMismatch={() => ((mismatch = true), void adding?.stop())} />
  {:else if status === 'removed'}
    <div role="alert" class="settings-result problem">This device was taken off the list. It has to join again with new keys.</div>
  {:else if !status}
    {#if own && !byText}
      <QrCode text={own.text} label="Your code as a QR code" />
    {/if}
    <Step n={steps ? 2 : undefined}><div class="box"><p role="status">Waiting for the new device…</p></div></Step>
    {@render cancelButton()}
  {:else if !confirmed}
    <Step n={steps ? 2 : undefined}>
      <div class="box">
        <p role="status">Waiting for the new device…</p>
        {#if late}<p>The new device may have stopped. Cancel and start again.</p>{/if}
      </div>
    </Step>
    {@render cancelButton()}
  {:else if status === 'listed'}
    <div class="box"><h3>Already in the group</h3><p>This device was away. It only needs to catch up.</p></div>
    <div class="settings-step"><Step n={steps ? 3 : undefined} label={saving.working ? 'Adding…' : 'Catch it up'} disabled={saving.working} onclick={() => void add()} /></div>
    {@render cancelButton()}
  {:else if server}
    <div class="settings-form">
      <label for="server-label">Label</label>
      <div><input id="server-label" class="kit-field" bind:value={label} maxlength="20" autocomplete="off" placeholder="Pi" /></div>
      <p>A server keeps the data in sync. It shows as a green dot on the group’s page, never as a person.</p>
    </div>
    <div class="settings-step"><Step n={steps ? 3 : undefined} label={saving.working ? 'Adding…' : lock ? 'Add with the lock' : 'Add'} disabled={!ready || saving.working} onclick={() => void add()} /></div>
    {@render cancelButton()}
  {:else}
    <h2 class="kit-head">Player</h2>
    <div class="chips" role="group" aria-label="Player">
      {#each group.players as one (one.id)}
        <button type="button" class="kit-chip" aria-pressed={!typing && player === one.id} disabled={locked} onclick={() => void pick(one.id)}>{one.name}</button>
      {/each}
      <button type="button" class="kit-chip" aria-pressed={typing} disabled={locked} onclick={() => ((typing = true), (existing = []), (removing = []))}>+ New player</button>
    </div>
    {#if typing}
      <div class="settings-form">
        <div><input class="kit-field" bind:value={newPlayer} maxlength="40" autocomplete="off" placeholder="Name" disabled={locked} aria-label="New player’s name" /></div>
      </div>
    {/if}
    {#if existing.some(one => !one.own)}
      <h2 class="kit-head">Old device</h2>
      <div class="chips" role="group" aria-label="Old device">
        {#each existing.filter(one => !one.own) as one (one.id)}
          <button type="button" class="kit-chip" aria-pressed={removing.includes(one.id)} onclick={() => toggle(one.id)}>
            {existing.length === 1 ? `Remove ${who}’s old device` : `Remove ${who}’s ${one.label || 'device'}`}
          </button>
        {/each}
      </div>
      {#if removing.length}<p>{removing.length === 1 ? 'It is' : 'They are'} taken off the list as soon as the new device is in, as in the admin panel: games and decks stay, and the group gets a new secret.</p>{/if}
    {/if}
    {#if staying.length}
      <div class="settings-form">
        {#if needsOld}
          <label for="old-label">Label for {who}’s current device</label>
          <div><input id="old-label" class="kit-field" bind:value={oldLabel} maxlength="20" autocomplete="off" placeholder="For example main" /></div>
        {/if}
        <label for="new-label">Label for the new device</label>
        <div><input id="new-label" class="kit-field" bind:value={label} maxlength="20" autocomplete="off" placeholder="For example tablet" /></div>
        <p>{needsOld ? `${who} has a device already, so both are labelled.` : `${who} has ${staying.length} devices already.`} A label tells them apart in the admin panel.</p>
      </div>
    {/if}
    <div class="settings-step"><Step n={steps ? 3 : undefined} label={saving.working ? 'Adding…' : lock ? 'Add with the lock' : 'Add'} disabled={!ready || saving.working} onclick={() => void add()} /></div>
    {@render cancelButton()}
  {/if}
  {#if !stopped && !expired}<NotSaved {saving} />{/if}
</Page>

<style>
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
</style>
