<script lang="ts">
  import type { Snippet } from 'svelte'
  import { joinAgain } from '../../members-app'
  import Confirm from '../../ui/Confirm.svelte'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'
  import { startAnew } from './next-start'

  /**
   * "Join again with new keys", for a device whose old keys can't be listed again (removed, out of step, or refused by the admin on scanning in): the device leaves the
   * group, which takes its keys and the group's data on this phone with it, then the app starts anew on the join page, where the next joining makes new keys. Not while a game
   * runs, as with Leave. `children` are the buttons that go after it (Leave, Cancel).
   */
  const { gameRunning = false, children }: { gameRunning?: boolean; children?: Snippet } = $props()

  let asking = $state(false)
  const saving = new Attempt()

  async function again() {
    if (await saving.run(joinAgain)) startAnew({ page: 'join' })
  }
</script>

{#if asking}
  <div class="settings-step">
    <Confirm
      title="Join again"
      lines={['This device leaves the group: its keys and the group’s data on it go. Then scan in with the admin; the data comes back from the others.']}
      keep="Cancel"
      act="Join again"
      onKeep={() => (asking = false)}
      onAct={() => void again()}
    />
  </div>
{:else}
  <div class="settings-step">
    {#if gameRunning}
      <p class="after-game">Join again after the game.</p>
    {:else}
      <button type="button" class="kit-button primary wide" onclick={() => (asking = true)}>Join again with new keys</button>
    {/if}
    {@render children?.()}
  </div>
{/if}
<NotSaved {saving} />

<style>
  .after-game {
    margin-bottom: 12px;
    color: var(--soft);
    text-align: center;
  }
</style>
