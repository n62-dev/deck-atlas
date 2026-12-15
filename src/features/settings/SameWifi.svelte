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
<p>
  Phones of your group share by themselves while the app is open on both. They need the same Wi-Fi, with internet: they find each
  other through public servers, which see your IP address but nothing of your group.
</p>
{#if nearby.phones}
  <p class="settings-message">Connected to {nearby.phones} {nearby.phones === 1 ? 'phone' : 'phones'}.</p>
{:else}
  <p class="settings-message">No other phone found yet.</p>
  <!-- A fresh page, because joining again on an open one often fails (docs/data-and-sync.md). -->
  <button type="button" class="settings-button mt-3" onclick={() => location.reload()}>Search again</button>
{/if}
{#if nearby.outdated}
  <p role="alert" class="settings-problem">Another phone sent something this version can’t read. Update the app to get it.</p>
{/if}
