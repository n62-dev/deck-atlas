<script lang="ts">
  import Overlay from '../../ui/Overlay.svelte'
  import '../../ui/confirm.css'

  /**
   * The window a new admin sees once, the first time the group's page opens on the admin's phone: where the admin panel is, with the
   * guide in it (`admin-guide.ts`). The question card's look, one button. Closing it any other way (a tap beside it, back) counts as seen too.
   */
  const { onOk }: { onOk: () => void } = $props()
  let ok: HTMLButtonElement
  $effect(() => ok.focus({ preventScroll: true }))
</script>

<Overlay onClose={onOk}>
  <div class="confirm w-full max-w-sm shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="admin-welcome-title">
    <h2 id="admin-welcome-title" class="confirm-title">You are the admin</h2>
    <p class="confirm-line">The shield at the top opens the admin panel.</p>
    <p class="confirm-line">There you add and remove devices, and find the recovery code.</p>
    <p class="confirm-line">Keep the recovery code safe: with it another phone can become the admin if yours is lost.</p>
    <div class="confirm-buttons one">
      <button type="button" bind:this={ok} class="kit-button primary" onclick={onOk}>OK</button>
    </div>
  </div>
</Overlay>

<style>
  .one {
    grid-template-columns: 1fr;
  }
</style>
