<script lang="ts">
  import { ChevronLeft } from '@lucide/svelte'
  import type { Snippet } from 'svelte'

  /**
   * One of Settings' pages: the way back, named after the page below as on an iPhone ("‹ Settings", "‹ Groups"), the title, then the page.
   * Android's back button goes the same way (App.svelte). A "?" goes beside the row or heading it explains, not the title; `action` is an
   * icon right after the title, such as the group's Rename (et-26).
   */
  interface Props {
    title: string
    below: string
    onBack: () => void
    action?: Snippet
    children: Snippet
  }

  const { title, below, onBack, action, children }: Props = $props()
</script>

<div class="page-top">
  <button type="button" class="back" onclick={onBack}><ChevronLeft size={22} aria-hidden="true" />{below}</button>
  {#if action}
    <div class="title">
      <h1>{title}</h1>
      {@render action()}
    </div>
  {:else}
    <h1>{title}</h1>
  {/if}
</div>
{@render children()}

<style>
  /* Back and the title stay at the top while a long page scrolls (et-40), on a window of at least 440 px as Atlas's pages. Up over the
     page's 24 px padding to its top, so Back stands 12 px down as before (WebKit's shorter iPhone showed it 12 px lower). */
  .page-top {
    position: relative;
    z-index: 2;
    margin: -24px -1rem 0;
    padding: 12px 1rem 0;
    background: var(--color-bg);
  }
  @media (min-height: 440px) {
    .page-top {
      position: sticky;
      top: 0;
    }
  }

  /* On its own line, a little into the page's padding above it; the title's letters reach a few pixels above its line, so they keep clear. */
  .back {
    display: flex;
    width: fit-content;
    align-items: center;
    gap: 4px;
    min-height: 48px;
    margin: 0 0 6px -10px;
    padding: 0 12px;
    border: 0;
    border-radius: 14px;
    background: none;
    color: var(--color-accent);
    font-weight: 600;
  }

  /* A long group name breaks between words, and inside one only where it doesn't fit (Chrome's zoom, et-17). */
  h1 {
    margin-bottom: 0.75rem;
    font-size: 1.875rem;
    line-height: 2.25rem;
    font-weight: 700;
    color: white;
    overflow-wrap: break-word;
  }

  /* The icon after the title's last word, in the middle of its line. */
  .title {
    display: flex;
    align-items: flex-end;
    gap: 0.125rem;
    margin-bottom: 0.75rem;
  }

  .title h1 {
    min-width: 0;
    margin-bottom: 0;
  }

  .title > :global(button) {
    margin-bottom: -6px;
  }
</style>
