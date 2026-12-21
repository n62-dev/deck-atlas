<script lang="ts">
  import { startAnew } from './next-start'
  import type { Nearby } from './nearby'

  /**
   * One quiet line under the people, only when something is off: "No internet" (phones find each other through the internet), or "Nobody else online" with Search again
   * once the first seconds of looking are over (et-26). Nothing while searching or while others are online. Another phone's newer version asks for an update.
   */
  const { nearby }: { nearby: Nearby } = $props()

  // Without internet nobody can be found. Online it can't tell a failure from nobody there.
  let online = $state(navigator.onLine)
</script>

<svelte:window ononline={() => (online = true)} onoffline={() => (online = false)} />

{#if !online && !nearby.phones}
  <p class="note warn">No internet</p>
{:else if !nearby.phones && !nearby.searching}
  <div class="note">
    <span>Nobody else online</span>
    <!-- A fresh page, because joining again on an open one often fails (docs/data-and-sync.md); it opens on this page again, not at home. -->
    <button type="button" class="kit-button" onclick={() => startAnew({ page: 'group' })}>Search again</button>
  </div>
{/if}
{#if nearby.outdated}
  <p role="alert" class="settings-problem">Another phone sent something newer. Update the app.</p>
{/if}

<style>
  .note {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0 0.5rem;
    margin: 0.5rem 0 0;
    font-size: 0.875rem;
    line-height: 1.5rem;
    color: var(--settings-hint);
  }

  .warn {
    color: var(--color-accent-2);
  }
</style>
