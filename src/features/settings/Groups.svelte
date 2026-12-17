<script lang="ts">
  import { db, live } from '../../db/database'
  import { readGroup } from '../../db/group'
  import JoinOrStart from './JoinOrStart.svelte'
  import PageRow from './PageRow.svelte'

  /**
   * The groups on this phone, today one; a tap opens the group's page (`onOpen`). Without a group: joining or starting one, and then its
   * page. A second group would be one more row (docs/groups-design.md, "Second step").
   */
  const { onOpen, onStarted }: { onOpen: () => void; onStarted: () => void } = $props()

  // undefined until it has been read, null without a group.
  const group = live(() => readGroup(db))
</script>

{#if $group === null}
  <JoinOrStart {onStarted} onJoined={onOpen} />
{:else if $group}
  <ul class="mt-4" aria-label="Your groups">
    <PageRow label={$group.name ?? 'Your group'} {onOpen} />
  </ul>
{/if}
