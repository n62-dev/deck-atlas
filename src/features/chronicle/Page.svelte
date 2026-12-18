<script lang="ts">
  import { ChevronLeft } from '@lucide/svelte'
  import type { Snippet } from 'svelte'

  /**
   * One of Chronicle's pages over the ranking, a player's or a game's: Back and the title, then the page. The headings, cards and soft
   * text inside look the same on every page.
   */
  const { label, title, onBack, children }: { label: string; title: string; onBack: () => void; children: Snippet } = $props()
</script>

<section class="chronicle-page" aria-label={label}>
  <div class="inner">
    <div class="top">
      <button type="button" class="back" onclick={onBack}><ChevronLeft size={22} aria-hidden="true" />Back</button>
      {#if title}<h2>{title}</h2>{/if}
    </div>
    {@render children()}
  </div>
</section>

<style>
  .chronicle-page {
    position: absolute;
    inset: 0;
    z-index: 1;
    overflow-y: auto;
    overscroll-behavior: contain;
    scroll-padding-bottom: var(--way-room);
    background: var(--color-bg);
    color: var(--text);
    animation: page-in 0.22s ease-out;
  }
  @keyframes page-in {
    from {
      opacity: 0;
      translate: 0 18px;
    }
  }
  .inner {
    max-width: 620px;
    margin: 0 auto;
    padding: 0 18px max(24px, var(--way-room));
  }
  /* The title goes under Back where its longest word doesn't fit beside it (Chrome's zoom, et-17). Back and the title stay at the top
     while the page scrolls (et-40), on a window of at least 440 px as Atlas's pages. */
  .top {
    position: relative;
    z-index: 2;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 8px;
    margin: 0 -18px 10px;
    padding: 12px 18px 4px;
    background: var(--color-bg);
  }
  @media (min-height: 440px) {
    .top {
      position: sticky;
      top: 0;
    }
  }
  .back {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 4px;
    min-height: 48px;
    margin-left: -10px;
    padding: 0 12px;
    border: 0;
    border-radius: 14px;
    background: none;
    color: var(--portal);
    font-weight: 600;
  }
  h2 {
    flex: 1 1 0;
    max-width: 100%;
    margin: 0;
    font-size: 20px;
    font-weight: 700;
    overflow-wrap: break-word;
  }
  /* Without weight, so that a page’s own classes win. Also inside its parts. */
  :global(:where(.chronicle-page) h3) {
    margin: 22px 2px 8px;
    color: var(--soft);
    font-size: 14px;
    font-weight: 600;
  }
  :global(:where(.chronicle-page) p) {
    margin: 0;
  }
  :global(:where(.chronicle-page) .soft) {
    color: var(--soft);
  }
  :global(:where(.chronicle-page) .card) {
    padding: 14px;
    border-radius: 18px;
    background: var(--tile);
  }
</style>
