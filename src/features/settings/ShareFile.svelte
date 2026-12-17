<script lang="ts">
  import { db } from '../../db/database'
  import { everything, receive } from '../../db/receive'
  import { FileProblem, pack, unpack } from '../../sync/file'
  import { sendFile } from './send-file'
  import Help from '../../ui/Help.svelte'
  import { summaryOf } from './summary'

  const { groupKey }: { groupKey: string } = $props()

  let picker: HTMLInputElement
  let message = $state('')
  let problem = $state('')

  async function send() {
    message = problem = ''
    try {
      await sendFile(await pack(await everything(db), groupKey))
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
      message = summaryOf(await receive(db, await unpack(await file.text(), groupKey)))
    } catch (error) {
      problem = error instanceof FileProblem ? error.message : 'Couldn’t open it. Nothing changed. Try again.'
    }
    picker.value = '' // so the same file can be picked again
  }
</script>

<div class="settings-head">
  <h2>Share by file</h2>
  <Help label="About sharing by file">
    <p>The file holds everything this phone knows, and only your group can open it.</p>
    <p>Opening one adds what this phone doesn’t have yet; nothing newer is lost.</p>
  </Help>
</div>
<p>It is also your backup.</p>
<div class="mt-3 flex flex-wrap gap-2">
  <button type="button" class="tap-area settings-button" onclick={send}>Send a file</button>
  <button type="button" class="tap-area settings-button" onclick={() => picker.click()}>Open a file</button>
  <!-- The app saves .txt as text/plain (send-file.ts). Without accept, Chrome on Android first asks for the camera. -->
  <input bind:this={picker} type="file" accept=".txt,text/plain" hidden aria-label="File to open" onchange={open} />
</div>
{#if message}
  <p role="status" class="settings-message">{message}</p>
{/if}
{#if problem}
  <p role="alert" class="settings-problem">{problem}</p>
{/if}
