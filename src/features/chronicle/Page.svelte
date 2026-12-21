<script lang="ts">
  import type { Snippet } from 'svelte'
  import TopBar from '../../ui/TopBar.svelte'

  /**
   * One of Chronicle's pages over the ranking, a player's or a game's: Back and the title, then the page. The headings, cards and soft
   * text inside look the same on every page.
   */
  const { label, title, onBack, icons, children }: { label: string; title: string; onBack: () => void; icons?: Snippet; children: Snippet } = $props()
</script>

<section class="chronicle-page" aria-label={label}>
  <div class="inner">
    <TopBar {title} {onBack} {icons} />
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
    --top-bar-gap: 10px;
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
