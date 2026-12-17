<script lang="ts" module>
  export interface Nearby {
    phones: number
    outdated: boolean
  }
</script>

<script lang="ts">
  const { nearby }: { nearby: Nearby } = $props()
</script>

<h2>Share over the same Wi-Fi</h2>
{#if nearby.phones}
  <p class="settings-message">Connected to {nearby.phones} {nearby.phones === 1 ? 'phone' : 'phones'}.</p>
{:else}
  <p class="settings-message">No other phone found yet.</p>
  <!-- A fresh page, because joining again on an open one often fails (docs/data-and-sync.md). -->
  <button type="button" class="tap-area settings-button mt-3" onclick={() => location.reload()}>Search again</button>
{/if}
{#if nearby.outdated}
  <p role="alert" class="settings-problem">Another phone sent something newer. Update the app.</p>
{/if}
