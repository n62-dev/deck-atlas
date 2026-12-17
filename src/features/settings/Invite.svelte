<script lang="ts">
  import { onDestroy } from 'svelte'
  import { keyLink } from '../../sync/key-link'
  import { PressTracker } from '../../ui/press'

  /**
   * What "Show the key" shows (et-20): the QR code in the middle of the page, in its white card, the line how to scan it, and the key. A tap
   * or a long press on the key copies it (Norman; no Copy button since et-26); the key can't be selected, so the phone shows no selection or
   * callout. It copies as the finger lifts: a phone only lets a page write to the clipboard after a release (or a click, or a key), not on
   * touching down. A scroll that starts on the key cancels the press and copies nothing. "Copied." shows for two seconds, anew each time.
   */
  const { groupKey }: { groupKey: string } = $props()

  // A link to this app, so the phone's own camera also opens it. Scanning inside the app is what joins the right storage on an iPhone.
  const link = $derived(keyLink(groupKey, location.href))
  let message = $state('')
  let shown: ReturnType<typeof setTimeout> | undefined
  const presses = new PressTracker()
  onDestroy(() => (presses.cancelAll(), clearTimeout(shown)))

  async function copy() {
    clearTimeout(shown)
    message = ''
    try {
      await navigator.clipboard.writeText(groupKey)
      message = 'Copied.'
      shown = setTimeout(() => (message = ''), 2000)
    } catch {
      message = 'Couldn’t copy. Use the QR code instead.'
    }
  }
</script>

<!-- Loaded only here, like the scanner's decoder, so the app starts as fast as before. -->
{#await import('./qr-code') then { qrModules, svgPath }}
  {@const modules = qrModules(link)}
  <!-- Black on white, the quiet zone included, large enough for another phone to read from a dim screen and small enough to stay a card. -->
  <svg viewBox="0 0 {modules.length} {modules.length}" shape-rendering="crispEdges" role="img" aria-label="The group key as a QR code">
    <rect width="100%" height="100%" fill="#fff" />
    <path d={svgPath(modules)} fill="#000" />
  </svg>
{:catch}
  <!-- Its file is gone when another window updated the app (build-4); the new version has it. -->
  <p role="alert" class="settings-problem">Couldn’t show the QR code. Close the app and open it again.</p>
{/await}
<p class="scan mt-2!">Scan with the other phone’s camera, or in this app with + at the top of Settings. Hold the key to copy it.</p>
<div class="key">
  <!-- A finger's click is left out (`detail`): the release copied already. Keys' clicks copy. -->
  <button
    type="button"
    class="key-box"
    aria-label="Copy the key"
    onpointerdown={event => event.button === 0 && presses.start(event.pointerId, () => void copy())}
    onpointerup={event => presses.end(event.pointerId)}
    onpointerleave={event => presses.cancel(event.pointerId)}
    onpointercancel={event => presses.cancel(event.pointerId)}
    oncontextmenu={event => event.preventDefault()}
    onclick={event => event.detail === 0 && void copy()}
  >
    <code>{groupKey}</code>
  </button>
</div>
{#if message}
  <p role="status" class="settings-message">{message}</p>
{/if}

<style>
  svg {
    display: block;
    width: min(75%, 20rem);
    margin: 1rem auto 0;
    border-radius: 1rem;
  }

  .scan {
    text-align: center;
  }

  .key {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-top: 1rem;
  }

  .key-box {
    flex: 1;
    min-width: 0;
    min-height: 3rem;
    padding: 0.5rem 0.75rem;
    border: 1px solid rgb(255 255 255 / 0.15);
    border-radius: 0.5rem;
    background: var(--color-surface);
    color: white;
    text-align: left;
    touch-action: manipulation;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }

  code {
    font-size: 0.9375rem;
    line-height: 1.5rem;
  }
</style>
