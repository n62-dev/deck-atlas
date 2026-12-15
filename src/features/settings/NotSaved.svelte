<script lang="ts">
  import type { Attempt } from './attempt.svelte'

  const { saving }: { saving: Attempt } = $props()
</script>

{#if saving.failed}
  <p role="alert" class="settings-problem">That couldn’t be saved, and nothing was changed. Try again, or close the app and open it again.</p>
{/if}
