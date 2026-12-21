<script lang="ts">
  import './members.css'

  /**
   * A dashed box on the grey, in the place of a code or of the camera that is not there yet, with one short line. The button below it opens the camera.
   */
  const { text }: { text: string } = $props()
</script>

<div class="pair-box hole">{text}</div>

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
</style>
