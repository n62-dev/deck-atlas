<script lang="ts">
  import { FileText, Info, Send } from '@lucide/svelte'
  import Help from '../../ui/Help.svelte'
  import { groupFile, openGroupFile } from '../../members-app'
  import { FileProblem } from '../../sync/limits'
  import { fileName, sendFile } from './send-file'

  /**
   * Sharing by file, a section of its own: its head "Send or open a file" with a "?", then Send a file and Open a file side by side (docs/members-design.md section 5). The file holds the group's lists and edits, locked with its secret: only a phone of
   * the group opens it, and what is in it is checked like a message from a phone. It is also the backup. What opening said stays right under the buttons, in a box.
   */
  const { groupName }: { groupName: string | null } = $props()

  let picker: HTMLInputElement
  let message = $state('')
  let problem = $state('')

  async function send() {
    message = problem = ''
    try {
      await sendFile(await groupFile(), fileName(groupName))
    } catch (error) {
      console.error(error)
      problem = 'No file made, nothing sent. Try again.'
    }
  }

  async function open() {
    const file = picker.files?.[0]
    if (!file) return
    message = problem = ''
    try {
      const { edits, lists, forged } = await openGroupFile(await file.text())
      message = [edits ? `${edits} new ${edits === 1 ? 'change' : 'changes'}.` : '', lists ? 'The list of devices changed.' : '', forged ? `${forged} not accepted.` : ''].filter(Boolean).join(' ') || 'Nothing new.'
    } catch (error) {
      problem = error instanceof FileProblem ? error.message : 'Couldn’t open it. Nothing changed. Try again.'
    }
    picker.value = '' // so the same file can be picked again
  }
</script>

<div class="head-row">
  <h2 class="kit-head">Send or open a file</h2>
  <Help label="About sharing by file">
    <p>Everything this phone knows. Only your group can open it.</p>
    <p>Opening one adds what’s missing; nothing is lost.</p>
    <p>Also your backup.</p>
  </Help>
</div>
<div class="settings-actions">
  <button type="button" class="kit-button" onclick={send}><Send aria-hidden="true" />Send a file</button>
  <button type="button" class="kit-button" onclick={() => picker.click()}><FileText aria-hidden="true" />Open a file</button>
</div>
<!-- The app saves .txt as text/plain (send-file.ts). Without accept, Chrome on Android first asks for the camera. -->
<input bind:this={picker} type="file" accept=".txt,text/plain" hidden aria-label="File to open" onchange={open} />
{#if message}
  <div role="status" class="settings-result"><Info aria-hidden="true" />{message}</div>
{/if}
{#if problem}
  <div role="alert" class="settings-result problem"><Info aria-hidden="true" />{problem}</div>
{/if}

<style>
  /* Side by side, each half the row; under each other only where they don't fit (Chrome's zoom). */
  .settings-actions .kit-button {
    flex: 1 1 9rem;
  }
</style>
