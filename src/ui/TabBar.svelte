<script module lang="ts">
  export type Tab = 'atlas' | 'battlefield' | 'chronicle' | 'settings'
</script>

<script lang="ts">
  import { Map, ScrollText, Settings, Swords } from '@lucide/svelte'

  interface Props {
    current: Tab
    onSelect: (tab: Tab) => void
  }

  const { current, onSelect }: Props = $props()

  const tabs = [
    { id: 'atlas', label: 'Atlas', Icon: Map },
    { id: 'battlefield', label: 'Battlefield', Icon: Swords },
    { id: 'chronicle', label: 'Chronicle', Icon: ScrollText },
    { id: 'settings', label: 'Settings', Icon: Settings },
  ] as const
</script>

<nav class="grid grid-cols-4 border-t border-white/10 bg-surface" aria-label="Main">
  {#each tabs as { id, label, Icon } (id)}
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
