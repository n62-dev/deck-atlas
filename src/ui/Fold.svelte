<script lang="ts">
  import { ChevronRight } from '@lucide/svelte'
  import type { Snippet } from 'svelte'

  /**
   * What opens in place under its name (et-44): "Other" in Atlas and Chronicle, "Deleted decks". The name, how many, and a chevron at the
   * end of the line, › while closed and ⌄ while open, as Chronicle's nights. `open` opens it from outside; `onToggle` hears every change.
   * `class` names it for its page.
   */
  const { class: name = '', label, count, open = false, onToggle, children }: {
    class?: string
    label: string
    count: number
    open?: boolean
    onToggle?: (open: boolean) => void
    children: Snippet
  } = $props()
</script>

<details class="fold {name}" {open} ontoggle={event => onToggle?.(event.currentTarget.open)}>
  <summary>{label} <span class="number">{count}</span><ChevronRight class="chevron" size={20} aria-hidden="true" /></summary>
  {@render children()}
</details>

<style>
  .fold {
    margin-top: 6px;
  }
  summary {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 48px;
    padding: 0 10px 0 8px;
    color: var(--soft);
    font-weight: 600;
    cursor: pointer;
    list-style: none;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  .number {
    padding: 1px 9px;
    border-radius: 99px;
    background: var(--tile);
    font-size: 13px;
  }
  summary :global(.chevron) {
    flex: none;
    margin-left: auto;
  }
  .fold[open] > summary {
    margin-bottom: 6px;
  }
  .fold[open] > summary :global(.chevron) {
    rotate: 90deg;
  }
</style>
