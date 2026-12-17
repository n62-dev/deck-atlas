<script lang="ts">
  import { ScanQrCode } from '@lucide/svelte'
  import { onMount } from 'svelte'
  import { db } from '../../db/database'
  import { joinGroup, startGroup } from '../../db/group'
  import { newKey } from '../../sync/group-key'
  import { keyFromText } from '../../sync/key-link'
  import { focusFirst } from '../../ui/focus'
  import { Attempt } from './attempt.svelte'
  import { inIphoneBrowser, takeLinkedKey } from './join-link'
  import NotSaved from './NotSaved.svelte'
  import Scanner from './Scanner.svelte'

  /** Right after the group has started on this phone, or this phone has joined one. */
  const { onStarted, onJoined }: { onStarted: () => void; onJoined: () => void } = $props()

  const linkedKey = takeLinkedKey()
  const iphoneBrowser = linkedKey !== '' && inIphoneBrowser()
  let typedKey = $state(linkedKey)
  let groupName = $state('')
  let myName = $state('')
  /** Starting a group goes in two steps: its name, then your own. */
  let secondStep = $state(false)
  let wrongKey = $state(false)
  let canScan = $state(false)
  let scanning = $state(false)
  const saving = new Attempt()

  // Without a camera there is nothing to scan with; typing the key always works.
  onMount(() => {
    navigator.mediaDevices?.enumerateDevices?.().then(
      devices => (canScan = devices.some(device => device.kind === 'videoinput')),
      () => {}
    )
  })

  async function join(event: SubmitEvent) {
    event.preventDefault()
    const key = await keyFromText(typedKey)
    wrongKey = key === null
    if (key !== null) await joinWith(key)
  }

  async function joinWith(key: string) {
    if (!(await saving.run(() => joinGroup(db, key)))) return
    keepData()
    onJoined()
  }

  function scanned(key: string) {
    scanning = false
    typedKey = key
    wrongKey = false
    void joinWith(key)
  }

  function next(event: SubmitEvent) {
    event.preventDefault()
    secondStep = true
  }

  async function start(event: SubmitEvent) {
    event.preventDefault()
    if (!(await saving.run(async () => startGroup(db, await newKey(), groupName.trim(), myName.trim())))) return
    keepData()
    onStarted()
  }

  /** Asks the browser not to delete the data when space runs out. */
  function keepData() {
    void navigator.storage?.persist?.()
  }
</script>

{#if secondStep}
  <h2>{groupName.trim()}</h2>
  <form class="settings-form" onsubmit={start} use:focusFirst>
    <label for="first-name">Your name</label>
    <div>
      <input id="first-name" bind:value={myName} maxlength="40" autocomplete="off" placeholder="Wren" />
      <button class="tap-area settings-button" disabled={!myName.trim()}>Start</button>
    </div>
  </form>
  <button type="button" class="tap-area settings-button mt-3" onclick={() => (secondStep = false)}>Back</button>
{:else}
  <h2>Your group</h2>
  <form class="settings-form" onsubmit={join}>
    <label for="group-key">Join your group</label>
    <div>
      <input id="group-key" bind:value={typedKey} autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Group key" />
      {#if canScan}
        <button type="button" class="tap-area settings-button" aria-label="Scan QR code" title="Scan QR code" onclick={() => (scanning = true)}>
          <ScanQrCode size={20} aria-hidden="true" />
        </button>
      {/if}
      <button class="tap-area settings-button" disabled={!typedKey.trim()}>Join</button>
    </div>
    {#if wrongKey}
      <p role="alert" class="settings-problem">Key incomplete or mistyped</p>
    {/if}
    {#if iphoneBrowser}
      <p>iPhone: add the app to the Home Screen first, and join there.</p>
    {/if}
  </form>

  <h2>Or start a new group</h2>
  <form class="settings-form" onsubmit={next}>
    <label for="group-name">The group’s name</label>
    <div>
      <input id="group-name" bind:value={groupName} maxlength="40" autocomplete="off" placeholder="Friday table" />
      <button class="tap-area settings-button" disabled={!groupName.trim()}>Next</button>
    </div>
  </form>
{/if}

<NotSaved {saving} />

{#if scanning}
  <Scanner onKey={scanned} onClose={() => (scanning = false)} />
{/if}
