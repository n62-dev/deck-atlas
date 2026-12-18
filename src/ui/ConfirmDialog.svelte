<script lang="ts">
  import { onMount } from 'svelte'
  import Overlay from './Overlay.svelte'

  /**
   * A question before something is done, with Cancel and the action. With `typeToConfirm` the action waits until that text is typed (as
   * GitHub asks before deleting a repository; leaving a group, et-26): letter for letter, capitals and accents included (Norman). Only spaces
   * at the ends and the kind of apostrophe don't count, since an iPhone turns ' into ’ on its own. Enter confirms once it matches.
   */
  interface Props {
    title: string
    message: string
    confirmLabel: string
    destructive?: boolean
    typeToConfirm?: string
    onCancel: () => void
    onConfirm: () => void
  }

  const {
    title,
    message,
    confirmLabel,
    destructive = false,
    typeToConfirm,
    onCancel,
    onConfirm,
  }: Props = $props()

  let confirmButton: HTMLButtonElement
  let field = $state<HTMLInputElement>()
  let typed = $state('')
  const plain = (text: string) => text.trim().replace(/[‘’]/g, "'")
  const ready = $derived(typeToConfirm === undefined || plain(typed) === plain(typeToConfirm))

  onMount(() => (field ?? confirmButton).focus())

  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (ready) onConfirm()
  }
</script>

<Overlay onClose={onCancel}>
  <div
    class="w-full max-w-sm rounded-lg border border-white/15 bg-surface p-4 text-white shadow-2xl"
    role="dialog"
    aria-modal="true"
    aria-labelledby="confirmation-title"
    aria-describedby="confirmation-message"
  >
    <form onsubmit={submit}>
      <h2 id="confirmation-title" class="text-base font-semibold">{title}</h2>
      <p id="confirmation-message" class="mt-1 text-sm leading-5 text-white/55">{message}</p>
      {#if typeToConfirm !== undefined}
        <label for="type-to-confirm" class="mt-4 block text-sm leading-5 text-white/75">To confirm, type the name exactly as written</label>
        <code class="mt-1 block rounded-md bg-bg px-2 py-1 font-mono text-sm leading-6 break-words text-white select-text">{typeToConfirm}</code>
        <input
          id="type-to-confirm"
          bind:this={field}
          bind:value={typed}
          autocomplete="off"
          autocapitalize="off"
          autocorrect="off"
          spellcheck="false"
          class="mt-2 min-h-11 w-full rounded-lg border border-white/15 bg-bg px-3 text-base text-white"
        />
      {/if}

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
          disabled={!ready}
          class="tap-area confirm-action border-transparent disabled:opacity-40 {destructive ? 'bg-red-600 text-white hover:bg-red-500' : 'main'}"
        >
          {confirmLabel}
        </button>
      </div>
    </form>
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
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }

  /* The app's one blue with dark text, as every main button (et-34). */
  .main {
    background: var(--color-accent);
    color: var(--on-strong);
  }
</style>
