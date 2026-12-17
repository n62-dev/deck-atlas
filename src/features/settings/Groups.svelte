<script lang="ts">
  import { db, live } from '../../db/database'
  import { readGroup } from '../../db/group'
  import type { Nearby } from './LocalNetwork.svelte'
  import PageRow from './PageRow.svelte'

  /**
   * The groups on this phone, first on Settings' first page (Norman, et-26): today one, whose row opens its page (`onOpen`), with your alias
   * and the phones connected under its name. Without a group, a row to join or start one (`onJoin`). A second group would be one more row
   * (docs/groups-design.md, "Second step").
   */
  const { nearby, onOpen, onJoin }: { nearby: Nearby; onOpen: () => void; onJoin: () => void } = $props()

  // undefined until it has been read, null without a group.
  const group = live(() => readGroup(db))
  const phones = $derived(nearby.phones ? `Connected to ${nearby.phones} ${nearby.phones === 1 ? 'phone' : 'phones'}` : '')
</script>

<ul aria-label="Your groups">
  {#if $group === null}
    <PageRow label="Join or start a group" onOpen={onJoin} />
  {:else if $group}
    {@const alias = $group.own.me ? `Alias: ${$group.me?.name ?? ''}` : 'Pick your alias'}
    <PageRow label={$group.name ?? 'Your group'} note={[alias, phones].filter(Boolean).join(' · ')} {onOpen} />
  {/if}
</ul>
