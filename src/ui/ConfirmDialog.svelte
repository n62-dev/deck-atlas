<script lang="ts">
  import Confirm from './Confirm.svelte'
  import Overlay from './Overlay.svelte'

  /**
   * A question before something is done, in a window over the page: Cancel, the main button with the focus, and the action, as every question
   * (Confirm.svelte, et-36). `destructive` makes the action red. With `typeToConfirm` the action waits until that text is typed (as GitHub asks
   * before deleting a repository; leaving a group, et-26): letter for letter, capitals and accents included (Norman). Only spaces at the ends
   * and the kind of apostrophe don't count, since an iPhone turns ' into ’ on its own. Enter in the field confirms once it matches.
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

  const { title, message, confirmLabel, destructive = false, typeToConfirm, onCancel, onConfirm }: Props = $props()

  let typed = $state('')
  const plain = (text: string) => text.trim().replace(/[‘’]/g, "'")
  const ready = $derived(typeToConfirm === undefined || plain(typed) === plain(typeToConfirm))

  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (ready) onConfirm()
  }
</script>

<Overlay onClose={onCancel}>
  <form class="w-full max-w-sm shadow-2xl" onsubmit={submit}>
    <Confirm
      dialog
      {title}
      lines={[message]}
      keep="Cancel"
      act={confirmLabel}
      tone={destructive ? 'final' : 'plain'}
      actDisabled={!ready}
      onKeep={onCancel}
      onAct={onConfirm}
    >
      {#if typeToConfirm !== undefined}
        <label for="type-to-confirm" class="mt-4 block text-sm leading-5 text-white/75">To confirm, type the name exactly as written</label>
        <code class="mt-1 block rounded-md bg-bg px-2 py-1 font-mono text-sm leading-6 break-words text-white select-text">{typeToConfirm}</code>
        <input
          id="type-to-confirm"
          bind:value={typed}
          autocomplete="off"
          autocapitalize="off"
          autocorrect="off"
          spellcheck="false"
          class="mt-2 min-h-11 w-full rounded-lg border border-white/15 bg-bg px-3 text-base text-white"
        />
      {/if}
    </Confirm>
  </form>
</Overlay>
