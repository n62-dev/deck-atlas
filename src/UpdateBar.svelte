<script lang="ts">
  import { appUpdate } from './app-update.svelte'

  /**
   * "New version" with Update, at the bottom of the screen outside a game. While the way back is shown it ends above it, as the way back lies
   * over the last --way-room (E4-8).
   */
  const { aboveWayBack }: { aboveWayBack: boolean } = $props()
</script>

{#if appUpdate.ready}
  <div
    class="flex items-center justify-between gap-4 border-t border-white/10 px-4 py-2"
    style:margin-bottom={aboveWayBack ? 'var(--way-room)' : null}
    role="status"
  >
    <p class="text-sm text-white">New version</p>
    <button type="button" class="min-h-11 flex-shrink-0 rounded-lg bg-accent px-4 text-sm font-bold text-black" onclick={appUpdate.install}>
      Update
    </button>
  </div>
{/if}
