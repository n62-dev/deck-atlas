<script lang="ts">
  import { onDestroy } from 'svelte'
  import { CircleAlert, LoaderCircle, SearchX, X } from '@lucide/svelte'
  import type { CommanderCard } from '../core/types'

  interface Props {
    selected: CommanderCard | null
    /** A name to start with when no card is selected, such as the commander of a deck being changed. */
    text?: string
    search: (query: string, signal: AbortSignal) => Promise<CommanderCard[]>
    label: string
    placeholder: string
    clearLabel: string
    emptyText: string
    /** A short remark shown beside a suggestion. */
    badge?: (card: CommanderCard) => string | null
    onPick: (card: CommanderCard) => void
    onClear: () => void
    /** What was typed, also when it isn't a card from the list: a name works without Scryfall. */
    onText?: (text: string) => void
    /** The field is needed and empty. */
    invalid?: boolean
  }

  const { selected, text = '', search, label, placeholder, clearLabel, emptyText, badge, onPick, onClear, onText, invalid = false }: Props = $props()

  const TYPING_PAUSE_MS = 300

  // Follows the selected card or the name given, and can be typed over.
  let query = $derived(selected?.name ?? text)
  let suggestions = $state<CommanderCard[]>([])
  let status = $state<'idle' | 'loading' | 'empty' | 'error'>('idle')
  let typingPause: ReturnType<typeof setTimeout>
  let running: AbortController | null = null

  function stopSearch() {
    clearTimeout(typingPause)
    running?.abort()
  }
  onDestroy(stopSearch)

  function finish(newQuery: string) {
    stopSearch()
    query = newQuery
    suggestions = []
    status = 'idle'
  }

  function onInput() {
    onText?.(query)
    if (!query.trim()) return finish(query)
    stopSearch()
    const current = new AbortController()
    running = current
    status = 'loading'
    typingPause = setTimeout(async () => {
      let found: CommanderCard[] = []
      let failed = false
      try {
        found = await search(query, current.signal)
      } catch {
        failed = true
      }
      if (current.signal.aborted) return
      suggestions = found
      status = failed ? 'error' : found.length > 0 ? 'idle' : 'empty'
    }, TYPING_PAUSE_MS)
  }

  function pick(card: CommanderCard) {
    finish(card.name)
    onPick(card)
  }

  function clear() {
    finish('')
    onClear()
  }
</script>

<div class="relative">
  <div class="flex items-center gap-2">
    {#if selected}
      {#key selected.imageUrl}
        <img
          src={selected.imageUrl}
          alt=""
          class="h-10 w-10 flex-shrink-0 rounded-md object-cover"
          onerror={event => ((event.currentTarget as HTMLImageElement).hidden = true)}
        />
      {/key}
    {/if}
    <input
      type="text"
      bind:value={query}
      oninput={onInput}
      aria-label={label}
      aria-invalid={invalid || undefined}
      maxlength="120"
      autocomplete="off"
      {placeholder}
      class="min-h-11 min-w-0 flex-1 rounded-lg border border-white/10 bg-black/10 px-3 py-2 text-sm text-white placeholder:text-gray-500 focus:border-accent focus:outline-none"
    />
    {#if status === 'loading'}
      <LoaderCircle size={16} class="flex-shrink-0 animate-spin text-gray-500" aria-label="Searching" />
    {:else if query}
      <button
        type="button"
        aria-label={clearLabel}
        class="tap-area flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-accent"
        onclick={clear}
      >
        <X size={16} strokeWidth={2.25} />
      </button>
    {/if}
  </div>

  {#if suggestions.length > 0}
    <ul class="absolute inset-x-0 top-full z-30 mt-1 max-h-56 overflow-y-auto rounded-lg border border-white/15 bg-surface shadow-xl">
      {#each suggestions as card (card.name)}
        {@const remark = badge?.(card)}
        <li>
          <button
            type="button"
            class="flex min-h-12 w-full items-center gap-2 px-3 py-2 text-left text-sm text-white hover:bg-white/10 focus-visible:bg-white/10 focus-visible:outline-none"
            onclick={() => pick(card)}
          >
            <span class="flex-1 truncate">{card.name}</span>
            {#if remark}
              <span class="flex-shrink-0 rounded-full bg-accent/20 px-2 py-0.5 text-[10px] font-semibold text-accent">
                {remark}
              </span>
            {/if}
          </button>
        </li>
      {/each}
    </ul>
  {:else if status === 'empty'}
    <p class="search-status text-white/45" role="status">
      <SearchX size={14} strokeWidth={2.25} /> {emptyText}
    </p>
  {:else if status === 'error'}
    <p class="search-status text-red-300" role="alert">
      <CircleAlert size={14} strokeWidth={2.25} /> Scryfall is unavailable. Try again.
    </p>
  {/if}
</div>

<style>
  .search-status {
    display: flex;
    min-height: 1.75rem;
    align-items: center;
    gap: 0.35rem;
    padding-top: 0.35rem;
    font-size: 0.75rem;
  }
</style>
