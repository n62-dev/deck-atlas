<script lang="ts">
  import EmptyCard from './EmptyCard.svelte'

  /**
   * Battlefield, Atlas and Chronicle without a group: one card (et-34). It points at the "+" at the top of Settings, and its button opens
   * Settings' first page with the "+" in view, never the "+" menu itself: people learn the "+" (Norman).
   */
  const { onOpenSettings }: { onOpenSettings: () => void } = $props()
</script>

<EmptyCard title="No group yet" line="To join or start one, tap + at the top of Settings." action="Open Settings" onAction={onOpenSettings} />
