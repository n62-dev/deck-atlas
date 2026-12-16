<script lang="ts">
  import { keyLink } from '../../sync/key-link'

  const { groupKey }: { groupKey: string } = $props()

  // A link to this app, so the phone's own camera also opens it. Scanning inside the app is what joins the right storage on an iPhone.
  const link = $derived(keyLink(groupKey, location.href))
</script>

<!-- Loaded only here, like the scanner's decoder, so the app starts as fast as before. -->
{#await import('./qr-code') then { qrModules, svgPath }}
  {@const modules = qrModules(link)}
  <!-- Black on white and large, so another phone reads it from a dim screen too. -->
  <svg
    class="my-2 block w-72 max-w-full rounded-sm"
    viewBox="0 0 {modules.length} {modules.length}"
    shape-rendering="crispEdges"
    role="img"
    aria-label="The group key as a QR code"
  >
    <rect width="100%" height="100%" fill="#fff" />
    <path d={svgPath(modules)} fill="#000" />
  </svg>
{/await}
