<script lang="ts">
  import { onMount } from 'svelte'
  import { db, live } from '../../db/database'
  import { readGroup } from '../../db/group'
  import { lastListed, listGroups, type PhoneGroup } from '../../db/groups'
  import { switchTo } from './next-start'
  import type { Nearby } from './WiFi.svelte'
  import PageRow from './PageRow.svelte'
  import { moved } from '../../ui/moved.svelte'

  /**
   * The groups on this phone, first on Settings' first page (Norman, et-26): a row per group. The open one opens its page (`onOpen`), with
   * its name in bold (fb-7), your alias and the phones connected under it; with several, it has a ✓, and a tap on another switches to it:
   * the app starts anew with that one open (et-28), never during a game. Without a group, a placeholder that only points at the "+"
   * (Norman: people learn the "+"), so it is text, not a button.
   */
  const { nearby, gameRunning, onOpen }: { nearby: Nearby; gameRunning: boolean; onOpen: () => void } = $props()

  // undefined until it has been read, null without a group.
  const group = live(() => readGroup(db))
  /** All groups on this phone, read once; until then as last listed, so the rows stay after a new start (E4-6). */
  let all = $state<PhoneGroup[]>(lastListed(db))
  // Without the list (an old browser) the open group still shows, alone.
  onMount(() => void listGroups(db).then(groups => (all = groups), () => {}))
  /** The open group's row: as read, or as last listed until then. */
  const open = $derived($group ? { name: $group.name, alias: $group.me?.name ?? null } : all.find(other => other.open))
  const phones = $derived(nearby.phones ? `Connected to ${nearby.phones} ${nearby.phones === 1 ? 'phone' : 'phones'}` : '')
  const aliasOf = (alias: string | null) => (alias === null ? 'Not on the list' : `You are ${alias}`)
</script>

<ul aria-label="Your groups">
  {#if $group === null}
    {#if moved.old}
      <li class="placeholder"><span>Your group has moved</span><small>Ask Norman to scan you in: tap + Group, then Join a group</small></li>
    {:else}
      <li class="placeholder"><span>No group yet</span><small>Tap + Group to join or start one</small></li>
    {/if}
  {:else if open}
    {@const several = all.length > 1}
    {#each several ? all : [null] as other (other?.database ?? 'open')}
      {#if other === null || other.open}
        <PageRow label={open.name ?? 'New group'} note={[aliasOf(open.alias), phones].filter(Boolean).join(' · ')} marked={several ? true : undefined} bold {onOpen} />
      {:else}
        <PageRow
          label={other.name ?? 'New group'}
          note={aliasOf(other.alias)}
          value={gameRunning ? 'After the game' : 'Switch'}
          marked={false}
          disabled={gameRunning}
          onOpen={() => switchTo(other.database)}
        />
      {/if}
    {/each}
  {/if}
</ul>

<style>
  /* Dashed, as a place a group will fill; plain text. */
  .placeholder {
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-height: 4rem;
    padding: 0.5rem 0.75rem;
    border: 1px dashed rgb(255 255 255 / 0.22);
    border-radius: 14px;
    color: white;
  }

  .placeholder small {
    font-size: 0.875rem;
    line-height: 1.25rem;
    color: var(--settings-hint);
  }
</style>
