<script lang="ts">
  import { clearLog, readLog } from '../../sync/log'
  import { sendFile } from './send-file'

  /** The connection log for the hotspot tests (et-18): passed on as text, not read here. */
  let lines = $state(readLog().length)
  let message = $state('')
  $effect(() => {
    const timer = setInterval(() => (lines = readLog().length), 1000)
    return () => clearInterval(timer)
  })

  async function copy() {
    try {
      await navigator.clipboard.writeText(readLog().join('\n'))
      message = 'Copied.'
    } catch {
      message = 'Couldn’t copy. Try Send.'
    }
  }

  function clear() {
    clearLog()
    lines = 0
    message = ''
  }
</script>

<!-- A small part of Same Wi-Fi, for tests: a line and its buttons. -->
<p class="mt-4!">Connection log: <span>{lines} lines</span></p>
<div class="settings-actions">
  <button type="button" class="tap-area settings-button" onclick={copy}>Copy</button>
  <button type="button" class="tap-area settings-button" onclick={() => void sendFile(readLog().join('\n'), 'connection-log')}>Send</button>
  <button type="button" class="tap-area settings-button" onclick={clear}>Clear</button>
</div>
{#if message}
  <p role="status" class="settings-message">{message}</p>
{/if}
