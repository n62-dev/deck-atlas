<script lang="ts">
  import type { Snippet } from 'svelte'
  import './members.css'

  /**
   * A recovery code, shown once (docs/members-design.md section 3): in groups of four, a button to copy it, and a field where the whole code has to be pasted or typed back before
   * the main button works (spaces, dashes and capitals don't matter). Used when a group starts, for a new code, and for the new code after the recovery code was used.
   * The code is shown before anything is signed with it, so that leaving the page never loses a code that is in use.
   */
  const { code, label, busy = false, onUse, children }: { code: string; label: string; busy?: boolean; onUse: () => void; children?: Snippet } = $props()

  let typed = $state('')
  let copied = $state(false)
  const digits = (text: string) => text.toLowerCase().replace(/[\s-]/g, '')
  const matches = $derived(digits(typed) === digits(code))
  const wrong = $derived(typed !== '' && !matches && digits(typed).length >= digits(code).length)

  async function copy() {
    await navigator.clipboard?.writeText(code).catch(() => {})
    copied = true
  }
</script>

<form class="settings-form settings-step" onsubmit={event => (event.preventDefault(), matches && !busy && onUse())}>
  {@render children?.()}
  <p role="status" class="code-groups"><strong aria-label="Recovery code">{code}</strong></p>
  <div class="settings-actions"><button type="button" class="kit-button" onclick={() => void copy()}>{copied ? 'Copied' : 'Copy the code'}</button></div>
  <label for="recovery-back">Paste or type the whole code</label>
  <div>
    <input id="recovery-back" class="kit-field" bind:value={typed} autocomplete="off" autocapitalize="off" spellcheck="false" aria-invalid={wrong} />
  </div>
  {#if wrong}<p role="alert" class="settings-problem">That is not the code.</p>{/if}
  <button class="kit-button primary wide" disabled={!matches || busy}>{label}</button>
</form>
