<script lang="ts">
  import { ChevronLeft } from '@lucide/svelte'
  import type { Snippet } from 'svelte'

  /**
   * One of Settings' pages: the way back, named after the page below as on an iPhone ("‹ Settings", "‹ Groups"), the title with a "?" if it
   * has one, then the page. Android's back button goes the same way (App.svelte).
   */
  interface Props {
    title: string
    below: string
    onBack: () => void
    help?: Snippet
    children: Snippet
  }

  const { title, below, onBack, help, children }: Props = $props()
</script>

<button type="button" class="back" onclick={onBack}><ChevronLeft size={22} aria-hidden="true" />{below}</button>
<div class="title">
  <h1>{title}</h1>
  {@render help?.()}
</div>
{@render children()}

<style>
  /* On its own line, a little into the page's padding above it; the title's letters reach a few pixels above its line, so they keep clear. */
  .back {
    display: flex;
    width: fit-content;
    align-items: center;
    gap: 4px;
    min-height: 48px;
    margin: -12px 0 6px -10px;
    padding: 0 12px;
    border: 0;
    border-radius: 14px;
    background: none;
    color: var(--color-accent);
    font-weight: 600;
  }

  .title {
    display: flex;
    align-items: center;
  }

  /* A long group name breaks between words, and inside one only where it doesn't fit (Chrome's zoom, et-17). */
  h1 {
    min-width: 0;
    font-size: 1.875rem;
    line-height: 2.25rem;
    font-weight: 700;
    color: white;
    overflow-wrap: break-word;
  }
</style>
