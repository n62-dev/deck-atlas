<script lang="ts">
  import { Send } from '@lucide/svelte'
  import { readLog } from '../../sync/log'
  import { sendFile } from './send-file'

  /**
   * The connection log for the hotspot tests (et-18): passed on as text, not read here. One row, one button (et-26): Send opens the share
   * menu with the log as a file; a phone without one copies it instead, and says so. No Clear: each start of the app writes a line with the
   * time, so a test is found by its time.
   */
  let lines = $state(readLog().length)
  let message = $state('')
  $effect(() => {
    const timer = setInterval(() => (lines = readLog().length), 1000)
    return () => clearInterval(timer)
  })

  async function send() {
    const text = readLog().join('\n')
    const file = new File([text], 'connection-log.txt', { type: 'text/plain' })
    message = ''
    if (navigator.canShare?.({ files: [file] })) return sendFile(text, 'connection-log')
    try {
      await navigator.clipboard.writeText(text)
      message = 'No share menu here: copied it, paste it in a message.'
    } catch {
      await sendFile(text, 'connection-log')
    }
  }
</script>

<div class="settings-row settings-item">
  <span class="label">Connection log</span>
  <span class="value">{lines} lines</span>
  <button type="button" class="tap-area settings-button" aria-label="Send the connection log" onclick={send}><Send aria-hidden="true" />Send</button>
</div>
{#if message}
  <p role="status" class="settings-message">{message}</p>
{/if}
