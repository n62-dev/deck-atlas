<script lang="ts" module>
  export interface Nearby {
    phones: number
    outdated: boolean
  }
</script>

<script lang="ts">
  import ConnectionLog from './ConnectionLog.svelte'

  const { nearby }: { nearby: Nearby } = $props()

  // Phones find each other through the internet, so without it nobody can be found. Online it can't tell a failure from nobody there.
  let online = $state(navigator.onLine)
</script>

<svelte:window ononline={() => (online = true)} onoffline={() => (online = false)} />

<h2>Share over the same Wi-Fi</h2>
{#if nearby.phones}
  <p class="settings-message">Connected to {nearby.phones} {nearby.phones === 1 ? 'phone' : 'phones'}.</p>
{:else if !online}
  <p class="settings-message">No internet.</p>
{:else}
  <p class="settings-message">No other phone found yet.</p>
  <!-- A fresh page, because joining again on an open one often fails (docs/data-and-sync.md). -->
  <button type="button" class="tap-area settings-button mt-3" onclick={() => location.reload()}>Search again</button>
{/if}
{#if nearby.outdated}
  <p role="alert" class="settings-problem">Another phone sent something newer. Update the app.</p>
{/if}
<ConnectionLog />
