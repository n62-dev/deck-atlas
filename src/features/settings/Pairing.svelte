<script lang="ts">
  import { Copy } from '@lucide/svelte'
  import { onMount } from 'svelte'
  import { isCode, type Code } from '../../members-app'
  import QrCode from './QrCode.svelte'
  import ScanPlaceholder from './ScanPlaceholder.svelte'
  import Scanner from './Scanner.svelte'
  import Step from './Step.svelte'

  /**
   * The two scans, one side of them (docs/members-design.md section 4), in one box that never changes place: this device's code to be scanned, a dashed box with a line, or the
   * camera. The camera opens only on the "Scan" button. For a device without a camera (or a server, `textOnly`) the same two codes as text, which `onCode` is then told came by text
   * so that the check code follows. `onCode` says whether the text is a joining code. With `first` (the admin's device, which scans first) it starts at the dashed box, with no code
   * of its own to show: step 1, "Scan". The new device has three steps: a dashed box "Let the admin scan your code" with "OK" (1), its code with "Next" once the admin has scanned it
   * (2; it cannot know), then the dashed box to scan the admin's code (3). Each has a "Back" to the one before. Step labels only with the camera, never in text mode.
   */
  interface Props {
    own: Code | undefined
    /** Set where this device scans first: it has no code to show before the other is scanned, and starts at the dashed box. */
    first?: boolean
    /** The line in the dashed box. */
    scan: string
    /** The field for the other device's code, as text. */
    other: string
    textOnly?: boolean
    onCode: (text: string, byText: boolean) => Promise<boolean>
  }

  const { own, first = false, scan, other, textOnly = false, onCode }: Props = $props()

  /** How long the phone may take to say whether it has a camera, in milliseconds. */
  const CAMERA_WAIT = 3000
  /** Whether there is a camera to scan with; undefined until the phone has said. */
  let canScan = $state<boolean | undefined>()
  /** `intro`: the new device's first dashed box. `show`: this device's code. `ready`: the dashed box to scan. `scan`: the camera. `text`: both codes as text. */
  // Only where it starts: `first` doesn't change while the screen is open.
  // svelte-ignore state_referenced_locally
  let mode = $state<'intro' | 'show' | 'ready' | 'scan' | 'text'>(first ? 'ready' : 'intro')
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
    // A browser that never answers (headless Chromium on the Pi, 2026-12-23) counts as one without a camera; a late answer still counts.
    const timer = setTimeout(() => (canScan ??= false), CAMERA_WAIT)
    devices
      .then(
        found => (canScan = found.some(device => device.kind === 'videoinput')),
        () => (canScan = false)
      )
      .finally(() => clearTimeout(timer))
    return () => clearTimeout(timer)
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
    <div class="settings-step"><button type="button" class="kit-button quiet wide" onclick={() => (mode = first ? 'ready' : 'intro')}>Back</button></div>
  {/if}
{:else}
  {#if mode === 'scan' && own}
    <Scanner accept={scanned} onClose={() => (mode = 'ready')} />
  {:else if mode === 'show'}
    {#if own}<QrCode text={own.text} label="Your code as a QR code" />{/if}
  {:else}
    <ScanPlaceholder text={mode === 'intro' ? 'Let the admin scan your code' : scan} />
  {/if}
  <div class="settings-step">
    {#if mode === 'intro'}
      <Step n={1} label="OK" disabled={!own} onclick={() => (mode = 'show')} />
    {:else if mode === 'show'}
      <Step n={2} label="Next" disabled={!own} onclick={() => (mode = 'ready')} />
    {:else if mode === 'ready'}
      <Step n={first ? 1 : 3} label="Scan" disabled={!own} onclick={() => (mode = 'scan')} />
    {/if}
    <!-- One step back: from the camera to the dashed box, from the dashed box to this device's code and from the code to the first box (the new device). -->
    {#if mode === 'scan' || (!first && (mode === 'ready' || mode === 'show'))}<button type="button" class="kit-button quiet wide" onclick={() => (mode = mode === 'scan' ? 'ready' : mode === 'ready' ? 'show' : 'intro')}>Back</button>{/if}
  </div>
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
