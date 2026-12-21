<script lang="ts">
  /**
   * A joining code as a QR code: black on white, the quiet zone included, large enough for another phone to read from a dim screen. Loaded only where it is shown, like the
   * scanner's decoder, so the app starts as fast as before.
   */
  const { text, label }: { text: string; label: string } = $props()
</script>

<div class="qr">
  {#await import('./qr-code') then { qrModules, svgPath }}
    {@const modules = qrModules(text)}
    <svg viewBox="0 0 {modules.length} {modules.length}" shape-rendering="crispEdges" role="img" aria-label={label}>
      <rect width="100%" height="100%" fill="#fff" />
      <path d={svgPath(modules)} fill="#0b0d10" />
    </svg>
  {:catch}
    <!-- Its file is gone when another window updated the app; the new version has it. -->
    <p role="alert" class="problem">Couldn’t show the code. Close the app and open it again.</p>
  {/await}
</div>

<style>
  .qr {
    display: grid;
    place-items: center;
    width: min(78%, 260px);
    aspect-ratio: 1;
    margin: 14px auto 6px;
    border-radius: 18px;
    background: #fff;
    overflow: hidden;
  }

  .problem {
    padding: 12px;
    color: #0b0d10;
    font-size: 14px;
  }

  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>
