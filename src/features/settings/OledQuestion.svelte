<script lang="ts">
  import { onMount } from 'svelte'
  import Overlay from '../../ui/Overlay.svelte'

  /**
   * Asked once at first start, since a web app can't find out which screen a phone has. Closing it without an answer (beside it, Escape,
   * back) counts as the first answer, which protects the screen. Settings, Display can change it.
   */
  const { onAnswer }: { onAnswer: (oled: boolean) => void } = $props()

  let yes: HTMLButtonElement
  onMount(() => yes.focus())
</script>

<Overlay onClose={() => onAnswer(true)}>
  <div class="oled" role="dialog" aria-modal="true" aria-labelledby="oled-title" aria-describedby="oled-message">
    <h2 id="oled-title">Does this phone have an OLED screen?</h2>
    <p id="oled-message">
      Most newer iPhones and Android phones do. A life counter stays on for hours, which can leave marks on such a screen. With protection on,
      the game table turns black and its numbers move slowly.
    </p>
    <button type="button" class="main" bind:this={yes} onclick={() => onAnswer(true)}>Yes, or not sure</button>
    <button type="button" onclick={() => onAnswer(false)}>No</button>
  </div>
</Overlay>

<style>
  .oled {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    width: min(100vw - 20px, 460px);
    padding: 1.25rem;
    border-radius: 1.5rem;
    background: var(--tile);
    color: var(--text);
  }
  h2 {
    margin: 0;
    font-size: 1.25rem;
    font-weight: 700;
  }
  p {
    margin: 0 0 0.75rem;
    color: var(--soft);
    font-size: 0.9375rem;
    line-height: 1.4;
  }
  button {
    min-height: 3rem;
    border: 0;
    border-radius: 0.875rem;
    background: var(--raised);
    color: inherit;
    font-weight: 700;
  }
  .main {
    background: var(--strong);
    color: var(--on-strong);
  }
</style>
