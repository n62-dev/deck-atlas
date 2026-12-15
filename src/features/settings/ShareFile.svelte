<script lang="ts">
  import { db } from '../../db/database'
  import { everything, receive } from '../../db/receive'
  import { FileProblem, pack, unpack } from '../../sync/file'
  import { sendFile } from './send-file'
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
      problem = 'The file couldn’t be made, so nothing was sent. Try again.'
    }
  }

  async function open() {
    const file = picker.files?.[0]
    if (!file) return
    message = problem = ''
    try {
      message = summaryOf(await receive(db, await unpack(await file.text(), groupKey)))
    } catch (error) {
      problem = error instanceof FileProblem ? error.message : 'Opening the file failed, and nothing was changed. Try again.'
    }
    picker.value = '' // so the same file can be picked again
  }
</script>

<h2>Share by file</h2>
<p>
  The file holds everything your phone knows, and is also your backup. Only your group can open it. Opening one adds what you
  don’t have yet, and you can’t lose anything newer.
</p>
<div class="mt-3 flex flex-wrap gap-2">
  <button type="button" class="settings-button" onclick={send}>Send a file</button>
  <button type="button" class="settings-button" onclick={() => picker.click()}>Open a file</button>
  <input bind:this={picker} type="file" hidden aria-label="File to open" onchange={open} />
</div>
{#if message}
  <p role="status" class="settings-message">{message}</p>
{/if}
{#if problem}
  <p role="alert" class="settings-problem">{problem}</p>
{/if}
