<script lang="ts">
  import { renewKeys } from '../../members-app'
  import Confirm from '../../ui/Confirm.svelte'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'
  import { startAnew } from './next-start'

  /**
   * What a device that was taken off the list sees on the group's page (docs/members-design.md section 1): its data is hidden and nothing was deleted by itself. It may join
   * again, with new keys (its old ones can't be listed again; they are this phone's for every group on it), or leave the group.
   */
  const { adminName, onLeave }: { adminName: string; onLeave: () => void } = $props()

  let asking = $state(false)
  const saving = new Attempt()

  async function again() {
    if (await saving.run(renewKeys)) startAnew({ page: 'join' })
  }
</script>

<div class="empty">
  <h2>{adminName ? `${adminName} removed this device` : 'This device was removed'}</h2>
  <p>The group’s data is hidden. Nothing was deleted.</p>
</div>

{#if asking}
  <div class="settings-step">
    <Confirm
      title="Join again"
      lines={['This phone gets new keys, for every group on it. Then scan in with the admin.']}
      keep="Cancel"
      act="Join again"
      onKeep={() => (asking = false)}
      onAct={() => void again()}
    />
  </div>
{:else}
  <div class="settings-step">
    <button type="button" class="kit-button primary wide" onclick={() => (asking = true)}>Join again with new keys</button>
    <button type="button" class="kit-button red wide" onclick={onLeave}>Leave the group</button>
  </div>
{/if}
<NotSaved {saving} />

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
