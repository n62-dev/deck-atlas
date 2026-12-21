<script lang="ts">
  import { ChevronLeft } from '@lucide/svelte'
  import type { Snippet } from 'svelte'

  /**
   * The one top bar of an inner page (et-44, C3): "‹ Back" in blue on the left, `icons` (a pen, "?", undo) then `end` (the owner switch) at
   * the right end of Back's line, always (Norman, 2026-12-18). The title, 20 px, sits between them where it fits on one line, else on a line
   * of its own under them, where it may wrap; so a long deck name never pushes the icons away or lands between them. Spoken in that order:
   * Back, the title, the icons. `back` says "Cancel" where leaving drops what was typed. `backDisabled` greys Back and takes it out of the tab order while leaving would do harm (an add that runs). Where the page scrolls it stays at the top
   * (et-40), on a window of at least 440 px; lower (Chrome's 200 %, a phone held sideways) it would leave too little room, and it scrolls
   * with the page. It reaches over the page's side padding, `--page-pad` (18 px), has `--top-bar-top` (12 px) above Back and keeps
   * `--top-bar-gap` (8 px) to what follows.
   */
  const { title = '', back = 'Back', backDisabled = false, onBack, icons, end }: { title?: string; back?: string; backDisabled?: boolean; onBack: () => void; icons?: Snippet; end?: Snippet } =
    $props()

  let bar = $state<HTMLElement>()
  let under = $state(false)

  // Whether the title's one line fits between Back and the icons: its width without wrapping, measured for a moment. Measured again when
  // the bar, Back, the icons or the title change size (a turned phone, the browser's zoom, a pen that appears).
  $effect(() => {
    // Again when the title or the icons come and go (a deck's page has its name once the deck is read).
    void [title, icons, end]
    if (!bar) return
    const [backButton, heading, tools] = ['.back', 'h2', '.tools'].map(part => bar!.querySelector<HTMLElement>(part))
    const fit = () => {
      if (!heading || !backButton) return
      // The width of its words on one line, not of its box (under Back's line that is the bar's width, and it would never come back up).
      heading.style.whiteSpace = 'nowrap'
      const words = document.createRange()
      words.selectNodeContents(heading)
      const width = words.getBoundingClientRect().width / (bar!.getBoundingClientRect().width / bar!.offsetWidth || 1)
      heading.style.whiteSpace = ''
      // The middle column between Back and the icons, less the title's 8 px on each side. In the bar's own pixels, not the screen's: a
      // page that slides in is scaled.
      const right = tools ? tools.offsetLeft : bar!.clientWidth - parseFloat(getComputedStyle(bar!).paddingRight)
      under = width > right - backButton.offsetLeft - backButton.offsetWidth - 16
    }
    const watch = new ResizeObserver(fit)
    for (const part of [bar, backButton, heading, tools]) if (part) watch.observe(part)
    return () => watch.disconnect()
  })
</script>

<div class="top-bar" class:under bind:this={bar}>
  <button type="button" class="back" disabled={backDisabled} onclick={onBack}><ChevronLeft size={22} aria-hidden="true" />{back}</button>
  {#if title}<h2 class="title">{title}</h2>{/if}
  {#if icons || end}
    <div class="tools">{#if icons}<span class="icons">{@render icons()}</span>{/if}{@render end?.()}</div>
  {/if}
</div>

<style>
  .top-bar {
    position: relative;
    z-index: 3;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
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
    grid-area: 1 / 1;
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
    white-space: nowrap;
  }
  /* The kit's off look (.kit-button:disabled). */
  .back:disabled {
    opacity: 0.38;
  }
  .back:focus-visible {
    outline: 2px solid var(--strong);
    outline-offset: -2px;
  }
  h2 {
    grid-area: 1 / 2;
    margin: 0 8px;
    font-size: 20px;
    font-weight: 700;
    line-height: 1.3;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* Too long for Back's line: a line of its own under it, as wide as the bar, where it wraps. */
  .under h2 {
    grid-area: 2 / 1 / 3 / -1;
    margin: 0;
    padding-bottom: 4px;
    white-space: normal;
    overflow-wrap: break-word;
  }
  /* The icons and the owner together at the right end of Back's line, never apart. Icons at the end reach 10 px into the page's
     padding, as Back does on the left, so that two fit beside Back at Chrome's 200 %; the owner's square lines up with the fields. */
  .tools,
  .icons {
    display: flex;
    grid-area: 1 / 3;
    align-items: center;
    gap: 8px;
  }
  .icons {
    gap: 0;
  }
  .icons:last-child {
    margin-right: -10px;
  }
</style>
