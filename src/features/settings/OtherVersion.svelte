<script lang="ts">
  /**
   * The two devices of a joining run another protocol version (`src/sync/protocol.ts`), so nothing is gone on with. `older` is the device that has to be updated: this one, or the other.
   * The screen that shows it gives a way out (Start again, Close).
   */
  const { older }: { older: 'this' | 'other' } = $props()
</script>

<div role="alert" class="settings-result problem"><b>The other device runs another version.</b> {older === 'this' ? 'Update this app.' : 'Update the app on the older one.'}</div>
