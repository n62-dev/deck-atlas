<script lang="ts">
  import EmptyCard from './EmptyCard.svelte'
  import { moved } from './moved.svelte'

  /**
   * Battlefield, Atlas and Chronicle without a group: one card (et-34). It points at "+ Group" at the top of Settings, and its button opens
   * Settings' first page with the "+" in view, never its menu itself: people learn "+ Group" (Norman). A phone that still holds a group of the old
   * format says that the group has moved instead, and a phone taken off the list says so (its data is hidden, Settings has Join again and Leave).
   */
  const { onOpenSettings, removed = false }: { onOpenSettings: () => void; removed?: boolean } = $props()
</script>

{#if removed}
  <EmptyCard title="This device was removed" line="The group’s data is hidden. Nothing was deleted." action="Open Settings" onAction={onOpenSettings} />
{:else if moved.old}
  <EmptyCard title="Your group has moved" line="Your group now runs on the new version. Ask Norman to scan you in." action="Open Settings" onAction={onOpenSettings} />
{:else}
  <EmptyCard title="No group yet" line="To join or start one, tap + Group at the top of Settings." action="Open Settings" onAction={onOpenSettings} />
{/if}
