<script lang="ts">
  import { Copy } from '@lucide/svelte'
  import { onMount } from 'svelte'
  import { isCode, type Code } from '../../members-app'
  import QrCode from './QrCode.svelte'
  import ScanPlaceholder from './ScanPlaceholder.svelte'
  import Scanner from './Scanner.svelte'

  /**
   * The two scans, one side of them (docs/members-design.md section 4): this device's code to be scanned, a dashed box that opens the camera to scan the other's, and for a device
   * without a camera (or a server, `textOnly`) the same two codes as text, which `onCode` is then told came by text so that the check code follows. `onCode` says whether the text is
   * a joining code. With `first` (the admin's device, which scans first) the camera is open at once and this device's code is a dashed box with that line until the other is scanned.
   */
  interface Props {
    own: Code | undefined
    /** Set where this device scans first: the line in the place of its code, and the camera starts at once. */
    first?: string
    /** The dashed box that opens the camera. */
    scan: string
    /** The field for the other device's code, as text. */
    other: string
    textOnly?: boolean
    onCode: (text: string, byText: boolean) => Promise<boolean>
  }

  const { own, first, scan, other, textOnly = false, onCode }: Props = $props()

  /** Whether there is a camera to scan with; undefined until the phone has said. */
  let canScan = $state<boolean | undefined>()
  // Only where it starts: `first` doesn't change while the screen is open.
  // svelte-ignore state_referenced_locally
  let mode = $state<'show' | 'scan' | 'text'>(first ? 'scan' : 'show')
  let typed = $state('')
  let wrong = $state(false)
  let copied = $state(false)
  /** The typed code is being taken: a second tap on the button does nothing. */
  let busy = $state(false)
  const text = $derived(textOnly || canScan === false || mode === 'text')

  onMount(() => {
    if (textOnly) return
    const devices = navigator.mediaDevices?.enumerateDevices?.()
    if (!devices) return void (canScan = false)
    devices.then(
      found => (canScan = found.some(device => device.kind === 'videoinput')),
      () => (canScan = false)
    )
  })

  async function typedCode(event: SubmitEvent) {
    event.preventDefault()
    if (busy) return
    busy = true
    try {
      wrong = !(await onCode(typed, true))
    } finally {
      busy = false
    }
  }

  function scanned(found: string): boolean {
    const ok = isCode(found)
    if (ok) void onCode(found, false)
    return ok
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(own?.text ?? '')
      copied = true
    } catch {
      copied = false
    }
  }
</script>

{#if canScan === undefined && !textOnly}
  <!-- Asking the phone whether it has a camera. -->
{:else if text}
  <h2 class="kit-head">Join by text</h2>
  <p>Your code. Send it to the other device.</p>
  <div class="settings-form">
    <div><textarea class="kit-field own" readonly rows="4" aria-label="Your code" value={own?.text ?? ''}></textarea></div>
  </div>
  <div class="settings-actions">
    <button type="button" class="kit-button" onclick={() => void copy()}><Copy aria-hidden="true" />{copied ? 'Copied' : 'Copy my code'}</button>
  </div>
  <form class="settings-form" onsubmit={typedCode}>
    <label for="other-code">{other}</label>
    <div><textarea id="other-code" class="kit-field" rows="3" bind:value={typed} autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste the code" oninput={() => (wrong = false)}></textarea></div>
    {#if wrong}<p role="alert" class="settings-problem">That isn’t a code.</p>{/if}
    <div class="settings-step"><button class="kit-button primary wide" disabled={!typed.trim() || !own || busy}>Show the check code</button></div>
  </form>
  {#if canScan}
    <div class="settings-step"><button type="button" class="kit-button quiet wide" onclick={() => (mode = first ? 'scan' : 'show')}>Back</button></div>
  {/if}
{:else}
  {#if first}<ScanPlaceholder text={first} />{:else if own}<QrCode text={own.text} label="Your code as a QR code" />{/if}
  {#if mode === 'scan' && own}
    <Scanner accept={scanned} onClose={() => (mode = 'show')} />
  {:else}
    <ScanPlaceholder text={scan} disabled={!own} onclick={() => (mode = 'scan')} />
  {/if}
  <div class="settings-step">
    <button type="button" class="kit-button quiet wide" onclick={() => (mode = 'text')}>Join by text</button>
  </div>
{/if}

<style>
  .own {
    color: var(--soft);
    font-size: 13px;
  }
</style>
