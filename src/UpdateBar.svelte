<script lang="ts">
  import { appUpdate } from './app-update.svelte'

  /**
   * "New version" with Update, at the bottom of the screen outside a game. While the way back is shown it ends above it, as the way back lies
   * over the last --way-room (E4-8). It has its own background and stands above the pages' sticky bars and panels, so nothing shows
   * through it or covers it whichever page is open (Norman saw it caught in other parts).
   */
  const { aboveWayBack }: { aboveWayBack: boolean } = $props()
</script>

{#if appUpdate.ready}
  <div
    class="update-bar flex items-center justify-between gap-4 border-t border-white/10 px-4 py-2"
    style:margin-bottom={aboveWayBack ? 'var(--way-room)' : null}
    role="status"
  >
    <p class="text-sm text-white">New version</p>
    <button type="button" class="kit-button primary flex-shrink-0" onclick={appUpdate.install}>Update</button>
  </div>
{/if}

<style>
  .update-bar {
    position: relative;
    z-index: 20;
    flex: none;
    background: var(--color-bg);
  }
</style>
