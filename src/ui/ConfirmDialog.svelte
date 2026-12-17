<script lang="ts">
  import { onMount } from 'svelte'
  import Overlay from './Overlay.svelte'

  interface Props {
    title: string
    message: string
    confirmLabel: string
    destructive?: boolean
    onCancel: () => void
    onConfirm: () => void
  }

  const {
    title,
    message,
    confirmLabel,
    destructive = false,
    onCancel,
    onConfirm,
  }: Props = $props()

  let confirmButton: HTMLButtonElement

  onMount(() => confirmButton.focus())
</script>

<Overlay onClose={onCancel}>
  <div
    class="w-full max-w-sm rounded-lg border border-white/15 bg-surface p-4 text-white shadow-2xl"
    role="dialog"
    aria-modal="true"
    aria-labelledby="confirmation-title"
    aria-describedby="confirmation-message"
  >
    <h2 id="confirmation-title" class="text-base font-semibold">{title}</h2>
    <p id="confirmation-message" class="mt-1 text-sm leading-5 text-white/55">{message}</p>

    <div class="mt-5 grid grid-cols-2 gap-2">
      <button
        type="button"
        class="tap-area confirm-action border-white/15 text-white/75 hover:bg-white/10 hover:text-white"
        onclick={onCancel}
      >
        Cancel
      </button>
      <button
        bind:this={confirmButton}
        type="button"
        class="tap-area confirm-action border-transparent text-white {destructive
          ? 'bg-red-600 hover:bg-red-500'
          : 'bg-cyan-700 hover:bg-cyan-600'}"
        onclick={onConfirm}
      >
        {confirmLabel}
      </button>
    </div>
  </div>
</Overlay>

<style>
  .confirm-action {
    min-height: 2.75rem;
    border-width: 1px;
    border-radius: 0.5rem;
    font-size: 0.875rem;
    font-weight: 600;
    transition: background-color 150ms, color 150ms;
  }

  .confirm-action:focus-visible {
    outline: 2px solid rgb(85 193 224);
    outline-offset: 2px;
  }
</style>
