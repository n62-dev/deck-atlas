<script lang="ts">
  import JoinAgain from './JoinAgain.svelte'

  /**
   * What a device that was taken off the list sees on the group's page (docs/members-design.md section 1): its data is hidden and nothing was deleted by itself. It may join
   * again with new keys (its old ones can't be listed again: it leaves the group and scans in anew, `JoinAgain.svelte`), or leave the group.
   * The same card, without Leave, is for a device that is still on the list but keeps refusing the group's newer lists (`outOfStep`: an older admin or recovery code took it over while
   * it was away, review F6): it can join again with new keys as well. A device with no keys for the group (`lostKeys`: the app stopped while it left or joined) says so, and
   * does not blame the admin.
   */
  const { adminName, onLeave, outOfStep = false, lostKeys = false, gameRunning = false }: { adminName: string; onLeave?: () => void; outOfStep?: boolean; lostKeys?: boolean; gameRunning?: boolean } = $props()
</script>

<div class="empty">
  {#if outOfStep}
    <h2>This device is out of step</h2>
    <p>It keeps refusing the group’s newest lists. Join again with new keys, or ask {adminName || 'the admin'}.</p>
  {:else if lostKeys}
    <h2>This device lost its keys</h2>
    <p>The group’s data is hidden. Nothing was deleted. Join again with new keys.</p>
  {:else}
    <h2>{adminName ? `${adminName} removed this device` : 'This device was removed'}</h2>
    <p>The group’s data is hidden. Nothing was deleted.</p>
  {/if}
</div>

<JoinAgain {gameRunning}>
  {#if onLeave}<button type="button" class="kit-button red wide" onclick={onLeave}>Leave the group</button>{/if}
</JoinAgain>

<style>
  .empty {
    margin-top: 26px;
    padding: 28px 20px;
    border-radius: 18px;
    background: var(--tile);
    text-align: center;
  }

  h2 {
    margin-bottom: 6px;
    font-size: 1.25rem;
    font-weight: 700;
  }

  p {
    color: var(--soft);
    font-size: 15px;
    line-height: 1.4;
  }
</style>
