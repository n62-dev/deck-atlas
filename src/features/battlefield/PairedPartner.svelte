<script lang="ts">
  import { CircleAlert, SearchX, X } from '@lucide/svelte'
  import type { CommanderCard } from '../../core/types'

  interface Props {
    partner: CommanderCard | null
    status: 'idle' | 'loading' | 'empty' | 'error'
    onRemove: () => void
  }

  const { partner, status, onRemove }: Props = $props()
</script>

<!-- The second commander of a "Partner with" pair, which is looked up and not chosen. -->
<div class="flex items-center gap-2 pl-2 text-xs text-gray-400">
  {#if status === 'loading'}
    Loading partner…
  {:else if partner}
    <img
      src={partner.imageUrl}
      alt=""
      class="h-7 w-7 flex-shrink-0 rounded object-cover"
      onerror={event => ((event.currentTarget as HTMLImageElement).hidden = true)}
    />
    <span class="min-w-0 flex-1 truncate">Partners with {partner.name}</span>
    <button
      type="button"
      aria-label="Remove partner"
      class="flex h-9 w-9 items-center justify-center rounded-full text-gray-500 hover:bg-white/10 hover:text-white"
      onclick={onRemove}
    >
      <X size={14} strokeWidth={2.25} />
    </button>
  {:else if status === 'empty'}
    <span class="flex items-center gap-1.5 text-white/45" role="status">
      <SearchX size={13} strokeWidth={2.25} /> Paired commander not found
    </span>
  {:else if status === 'error'}
    <span class="flex items-center gap-1.5 text-red-300" role="alert">
      <CircleAlert size={13} strokeWidth={2.25} /> Paired commander unavailable
    </span>
  {/if}
</div>
