<script lang="ts">
  import './members.css'

  /**
   * A dashed box on the grey, in the place of a code or of the camera that is not there yet, with one short line. With `onclick` it is a button (it turns into the camera when
   * tapped), without it only says what to do first.
   */
  const { text, onclick, disabled = false }: { text: string; onclick?: () => void; disabled?: boolean } = $props()
</script>

{#if onclick}
  <button type="button" class="pair-box hole" {disabled} {onclick}>{text}</button>
{:else}
  <div class="pair-box hole">{text}</div>
{/if}

<style>
  .hole {
    padding: 12px;
    border: 2px dashed var(--soft);
    background: var(--tile);
    color: var(--soft);
    font: inherit;
    font-size: 15px;
    font-weight: 600;
    text-align: center;
  }

  button.hole:focus-visible {
    outline: 2px solid var(--strong);
    outline-offset: 2px;
  }

  button.hole:disabled {
    opacity: 0.5;
  }
</style>
