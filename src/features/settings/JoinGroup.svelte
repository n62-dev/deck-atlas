<script lang="ts">
  import { ScanQrCode } from '@lucide/svelte'
  import { onMount } from 'svelte'
  import { keyFromText } from '../../sync/key-link'
  import { focusFirst } from '../../ui/focus'
  import { useKey } from './add-group'
  import { Attempt } from './attempt.svelte'
  import { inIphoneBrowser, takeLinkedKey } from './join-link'
  import NotSaved from './NotSaved.svelte'
  import Scanner from './Scanner.svelte'

  /**
   * Joining a group with its key, typed, pasted or scanned, from Settings' "+" (et-28), or filled in by a QR code's link. A group this phone
   * has opens instead; a new one is joined at once. `onJoined` opens the group's page when it is the open group. The field, a hint where the
   * key is, and Join in the app's blue across the page (et-34).
   */
  const { onJoined }: { onJoined: () => void } = $props()

  const linkedKey = takeLinkedKey()
  const iphoneBrowser = linkedKey !== '' && inIphoneBrowser()
  let typedKey = $state(linkedKey)
  let wrongKey = $state(false)
  let canScan = $state(false)
  let scanning = $state(false)
  const saving = new Attempt()

  // Without a camera there is nothing to scan with; typing the key always works. A link's key with a typo says so at once (E4-2).
  onMount(() => {
    if (linkedKey) void keyFromText(linkedKey).then(key => (wrongKey = key === null))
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
    let here = false
    if (await saving.run(async () => void (here = await useKey(key)))) if (here) onJoined()
  }

  function scanned(key: string) {
    scanning = false
    typedKey = key
    wrongKey = false
    void joinWith(key)
  }
</script>

<form class="settings-form settings-step" onsubmit={join} use:focusFirst>
  <label for="group-key">The group’s key</label>
  <div>
    <input id="group-key" bind:value={typedKey} autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Group key" />
    {#if canScan}
      <button type="button" class="tap-area settings-button" aria-label="Scan QR code" title="Scan QR code" onclick={() => (scanning = true)}>
        <ScanQrCode size={20} aria-hidden="true" />
      </button>
    {/if}
  </div>
  {#if wrongKey}
    <p role="alert" class="settings-problem">Key incomplete or mistyped</p>
  {/if}
  <p>The key is on any phone in the group: Settings › the group › Show the key.</p>
  {#if iphoneBrowser}
    <p>iPhone: add the app to the Home Screen first, and join there.</p>
  {/if}
  <button class="tap-area settings-button settings-main" disabled={!typedKey.trim()}>Join</button>
</form>

<NotSaved {saving} />

{#if scanning}
  <Scanner onKey={scanned} onClose={() => (scanning = false)} />
{/if}
