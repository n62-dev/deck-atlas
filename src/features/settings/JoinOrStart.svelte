<script lang="ts">
  import { ScanQrCode } from '@lucide/svelte'
  import { onMount } from 'svelte'
  import { db } from '../../db/database'
  import { joinGroup, startGroup } from '../../db/group'
  import { newKey } from '../../sync/group-key'
  import { keyFromText } from '../../sync/key-link'
  import { Attempt } from './attempt.svelte'
  import { inIphoneBrowser, takeLinkedKey } from './join-link'
  import NotSaved from './NotSaved.svelte'
  import Scanner from './Scanner.svelte'

  const linkedKey = takeLinkedKey()
  const iphoneBrowser = linkedKey !== '' && inIphoneBrowser()
  let typedKey = $state(linkedKey)
  let name = $state('')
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
    if (await saving.run(() => joinGroup(db, key))) keepData()
  }

  function scanned(key: string) {
    scanning = false
    typedKey = key
    wrongKey = false
    void joinWith(key)
  }

  async function start(event: SubmitEvent) {
    event.preventDefault()
    if (await saving.run(async () => startGroup(db, await newKey(), name.trim()))) keepData()
  }

  /** Asks the browser not to delete the data when space runs out. */
  function keepData() {
    void navigator.storage?.persist?.()
  }
</script>

<form class="settings-form" onsubmit={join}>
  <label for="group-key">Join your group</label>
  <div>
    <input id="group-key" bind:value={typedKey} autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Group key" />
    {#if canScan}
      <button type="button" class="settings-button" aria-label="Scan QR code" title="Scan QR code" onclick={() => (scanning = true)}>
        <ScanQrCode size={20} aria-hidden="true" />
      </button>
    {/if}
    <button class="settings-button" disabled={!typedKey.trim()}>Join</button>
  </div>
  {#if wrongKey}
    <p role="alert" class="settings-problem">This isn’t a complete key, or it has a typo.</p>
  {/if}
  {#if iphoneBrowser}
    <p>On iPhone, add the app to your Home Screen and join inside it.</p>
  {/if}
</form>

<form class="settings-form" onsubmit={start}>
  <label for="first-name">Or start a new group</label>
  <div>
    <input id="first-name" bind:value={name} maxlength="40" autocomplete="off" placeholder="Your name" />
    <button class="settings-button" disabled={!name.trim()}>Start</button>
  </div>
</form>

<NotSaved {saving} />

{#if scanning}
  <Scanner onKey={scanned} onClose={() => (scanning = false)} />
{/if}
