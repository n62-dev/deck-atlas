<script lang="ts">
  import { REMOVAL_LEFT } from '../../db/admin-lock'
  import type { Attempt } from './attempt.svelte'

  const { saving }: { saving: Attempt } = $props()
</script>

{#if saving.failed}
  <p role="alert" class="settings-problem">{saving.listChanged ? 'The list changed. Try again.' : saving.removalLeft ? REMOVAL_LEFT : 'Couldn’t save. Try again.'}</p>
{/if}
