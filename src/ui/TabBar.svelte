<script lang="ts">
  import { AREAS, type Area } from './areas'

  interface Props {
    current: Area | null
    onSelect: (area: Area) => void
  }

  const { current, onSelect }: Props = $props()
</script>

<nav class="grid grid-cols-4 border-t border-white/10 bg-surface" aria-label="Main">
  {#each AREAS as { id, label, Icon } (id)}
    <button
      type="button"
      aria-current={current === id ? 'page' : undefined}
      class="flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent {current ===
      id
        ? 'text-accent'
        : 'text-white/55 hover:text-white'}"
      onclick={() => onSelect(id)}
    >
      <Icon size={20} strokeWidth={2} />
      {label}
    </button>
  {/each}
</nav>
