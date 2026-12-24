<script lang="ts">
  import type { NewsLine } from './core/whats-new'
  import NewsLines from './ui/NewsLines.svelte'
  import Overlay from './ui/Overlay.svelte'
  import './ui/confirm.css'

  /** What an update brought, once on each phone (FirstWindows.svelte). The question card's look, one button, as `AdminWelcome.svelte`. On a low window the list scrolls and OK stays. */
  const { lines, onClose }: { lines: NewsLine[]; onClose: () => void } = $props()
  let ok: HTMLButtonElement
  $effect(() => ok.focus({ preventScroll: true }))
</script>

<Overlay {onClose}>
  <div class="confirm news w-full max-w-sm shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="news-title">
    <h2 id="news-title" class="confirm-title">What’s new</h2>
    <div class="lines"><NewsLines {lines} /></div>
    <div class="confirm-buttons one">
      <button type="button" bind:this={ok} class="kit-button primary" onclick={onClose}>OK</button>
    </div>
  </div>
</Overlay>

<style>
  .news {
    display: flex;
    flex-direction: column;
    max-height: 100%;
  }
  .lines {
    min-height: 0;
    margin-top: 10px;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .one {
    grid-template-columns: 1fr;
  }
</style>
