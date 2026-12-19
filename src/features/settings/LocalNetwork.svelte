<script lang="ts" module>
  export interface Nearby {
    phones: number
    /** For the first seconds after the app started looking: until then "nobody found" would be too early. */
    searching: boolean
    outdated: boolean
  }
</script>

<script lang="ts">
  import Help from '../../ui/Help.svelte'
  import { startAnew } from './next-start'

  /** Sharing with the phones nearby, in one row: where it stands, and Search again only when nobody is found (et-26). */
  const { nearby }: { nearby: Nearby } = $props()

  // Phones find each other through the internet, so without it nobody can be found. Online it can't tell a failure from nobody there.
  let online = $state(navigator.onLine)
</script>

<svelte:window ononline={() => (online = true)} onoffline={() => (online = false)} />

<div class="settings-row settings-item">
  <span class="label">
    Local network
    <Help label="About the local network">
      <p>The same Wi-Fi, or a phone’s hotspot that the others join. Phones on it find each other and share by themselves.</p>
      <p>Hotspot phone: turn on the hotspot and mobile data first, then open the app.</p>
      <p>Found but not connecting:</p>
      <p>Hotspot phone: Settings → + Group → Scan a QR code → allow camera → Close. Then Search again.</p>
      <p>Still not: force quit the app and the browser, open again. Android: Settings → Apps → Chrome → Force stop.</p>
      <p>Only the open group shares. In several groups: open the same group on both phones.</p>
    </Help>
  </span>
  {#if nearby.phones}
    <span class="value on"><i></i>Connected to {nearby.phones} {nearby.phones === 1 ? 'phone' : 'phones'}</span>
  {:else if !online}
    <span class="value warn">No internet</span>
  {:else if nearby.searching}
    <span class="value"><i class="searching"></i>Searching…</span>
  {:else}
    <!-- Short, so that it and Search again fit beside the label on a phone. -->
    <span class="value">None found</span>
    <!-- A fresh page, because joining again on an open one often fails (docs/data-and-sync.md); it opens on this page again, not at home. -->
    <button type="button" class="kit-button" onclick={() => startAnew({ page: 'group' })}>Search again</button>
  {/if}
</div>
{#if nearby.outdated}
  <p role="alert" class="settings-problem">Another phone sent something newer. Update the app.</p>
{/if}

<style>
  /* The "?" beside the words, its tap area reaching into the row's height. */
  .label :global(.help) {
    margin-block: -2px;
  }

  .value {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
  }

  .on {
    color: var(--color-accent);
  }

  .warn {
    color: var(--color-accent-2);
  }

  i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: currentColor;
  }

  .searching {
    animation: searching 1.2s ease-in-out infinite;
  }

  @keyframes searching {
    50% {
      opacity: 0.25;
    }
  }
</style>
