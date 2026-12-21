<script lang="ts">
  import { db } from '../../db/database'
  import { listGroups } from '../../db/groups'
  import { renewKeys } from '../../members-app'
  import Confirm from '../../ui/Confirm.svelte'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'
  import { startAnew } from './next-start'

  /**
   * What a device that was taken off the list sees on the group's page (docs/members-design.md section 1): its data is hidden and nothing was deleted by itself. It may join
   * again, with new keys (its old ones can't be listed again; they are this phone's for every group on it), or leave the group.
   * The same card, without Leave, is for a device that is still on the list but keeps refusing the group's newer lists (`outOfStep`: an older admin or recovery code took it over while
   * it was away, review F6): it can join again with new keys as well.
   */
  const { adminName, onLeave, outOfStep = false }: { adminName: string; onLeave?: () => void; outOfStep?: boolean } = $props()

  let asking = $state(false)
  // The keys are this phone's for every group on it: new ones would drop it from the others, so joining again is offered only when this is its one group.
  let others = $state(0)
  void listGroups(db).then(groups => (others = groups.length - 1), () => {})
  const saving = new Attempt()

  async function again() {
    if (await saving.run(renewKeys)) startAnew({ page: 'join' })
  }
</script>

<div class="empty">
  {#if outOfStep}
    <h2>This device is out of step</h2>
    <p>It keeps refusing the group’s newest lists. Join again with new keys, or ask {adminName || 'the admin'}.</p>
  {:else}
    <h2>{adminName ? `${adminName} removed this device` : 'This device was removed'}</h2>
    <p>The group’s data is hidden. Nothing was deleted.</p>
  {/if}
</div>

{#if asking}
  <div class="settings-step">
    <Confirm
      title="Join again"
      lines={['This phone gets new keys. Then scan in with the admin.']}
      keep="Cancel"
      act="Join again"
      onKeep={() => (asking = false)}
      onAct={() => void again()}
    />
  </div>
{:else}
  <div class="settings-step">
    {#if others > 0}
      <p class="others">To join again with new keys, first leave the other groups on this phone.</p>
    {:else}
      <button type="button" class="kit-button primary wide" onclick={() => (asking = true)}>Join again with new keys</button>
    {/if}
    {#if onLeave}<button type="button" class="kit-button red wide" onclick={onLeave}>Leave the group</button>{/if}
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

  .others {
    margin-bottom: 12px;
    text-align: center;
  }

  p {
    color: var(--soft);
    font-size: 15px;
    line-height: 1.4;
  }
</style>
