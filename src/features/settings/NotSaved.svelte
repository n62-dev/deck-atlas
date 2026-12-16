<script lang="ts">
  import type { Attempt } from './attempt.svelte'

  const { saving }: { saving: Attempt } = $props()
</script>

{#if saving.failed}
  <p role="alert" class="settings-problem">Couldn’t save. Nothing changed. Try again.</p>
{/if}
