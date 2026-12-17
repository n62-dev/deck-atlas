<script lang="ts">
  import { keyLink } from '../../sync/key-link'

  /**
   * What "Show the key" shows (et-20): the QR code in the middle of the page, in its white card, the line how to scan it, and the key to
   * select or copy.
   */
  const { groupKey }: { groupKey: string } = $props()

  // A link to this app, so the phone's own camera also opens it. Scanning inside the app is what joins the right storage on an iPhone.
  const link = $derived(keyLink(groupKey, location.href))
  let message = $state('')

  async function copy() {
    try {
      await navigator.clipboard.writeText(groupKey)
      message = 'Copied.'
    } catch {
      message = 'Couldn’t copy. Select the key instead.'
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
{/await}
<p class="scan mt-2!">Scan with the other phone’s camera or with this app.</p>
<div class="key">
  <code>{groupKey}</code>
  <button type="button" class="tap-area settings-button" aria-label="Copy the key" onclick={copy}>Copy</button>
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

  code {
    flex: 1;
    min-width: 0;
    padding: 0.5rem 0.75rem;
    border: 1px solid rgb(255 255 255 / 0.15);
    border-radius: 0.5rem;
    background: var(--color-surface);
    color: white;
    font-size: 0.9375rem;
    line-height: 1.5rem;
    user-select: text;
  }
</style>
