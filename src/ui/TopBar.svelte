<script lang="ts">
  import { ChevronLeft } from '@lucide/svelte'
  import type { Snippet } from 'svelte'

  /**
   * The one top bar of an inner page (et-44, C3): "‹ Back" in blue and the title, 20 px, on one line; `icons` right after the title's last
   * word (a pen, "?", undo), `end` at the end of the line (Atlas's owner). `back` says "Cancel" where leaving drops what was typed. Where the
   * page scrolls it stays at the top (et-40), on a window of at least 440 px; lower (Chrome's 200 %, a phone held sideways) it would leave
   * too little room, and it scrolls with the page. The title goes under Back where its longest word doesn't fit beside it (Chrome's zoom).
   * It reaches over the page's side padding, `--page-pad` (18 px), has `--top-bar-top` (12 px) above Back and keeps `--top-bar-gap` (8 px)
   * to what follows.
   */
  const { title = '', back = 'Back', onBack, icons, end }: { title?: string; back?: string; onBack: () => void; icons?: Snippet; end?: Snippet } =
    $props()
</script>

<div class="top-bar">
  <button type="button" class="back" onclick={onBack}><ChevronLeft size={22} aria-hidden="true" />{back}</button>
  {#if title || icons}
    <div class="title">{#if title}<h2>{title}</h2>{/if}{#if icons}<span class="icons">{@render icons()}</span>{/if}</div>
  {/if}
  {@render end?.()}
</div>

<style>
  .top-bar {
    position: relative;
    z-index: 3;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 8px;
    margin: 0 calc(-1 * var(--page-pad, 18px)) var(--top-bar-gap, 8px);
    padding: var(--top-bar-top, 12px) var(--page-pad, 18px) 4px;
    background: var(--color-bg);
    color: var(--text);
  }
  @media (min-height: 440px) {
    .top-bar {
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
    color: var(--strong);
    font-size: 16px;
    font-weight: 600;
  }
  .back:focus-visible {
    outline: 2px solid var(--strong);
    outline-offset: -2px;
  }
  .title {
    flex: 1 1 0;
    max-width: 100%;
    font-size: 20px;
    overflow-wrap: break-word;
  }
  /* Inline, so that an icon follows the last word, also on a second line, which it makes 48 px high: nothing lies under its tap area. */
  h2 {
    display: inline;
    margin: 0;
    font-size: 20px;
    font-weight: 700;
    line-height: 1.3;
  }
  /* The icons go together: where the title fills its line they move to the next one as a group, never "?" here and undo there (CI's
     wider fonts showed it on the style's long title). */
  .icons {
    display: inline-flex;
    align-items: center;
    vertical-align: middle;
  }
</style>
