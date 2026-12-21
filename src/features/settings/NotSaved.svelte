<script lang="ts">
  import { NOT_DELIVERED, REMOVAL_LEFT } from '../../db/admin-lock'
  import type { Attempt } from './attempt.svelte'

  const { saving }: { saving: Attempt } = $props()
</script>

{#if saving.failed}
  <p role="alert" class="settings-problem">{saving.listChanged ? 'The list changed. Try again.' : saving.removalLeft ? REMOVAL_LEFT : saving.undelivered ? NOT_DELIVERED : 'Couldn’t save. Try again.'}</p>
{/if}
