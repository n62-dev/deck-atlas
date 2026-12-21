<script lang="ts">
  import type { Attempt } from './attempt.svelte'

  const { saving }: { saving: Attempt } = $props()
</script>

{#if saving.failed}
  <p role="alert" class="settings-problem">{saving.listChanged ? 'The list changed. Try again.' : 'Couldn’t save. Try again.'}</p>
{/if}
