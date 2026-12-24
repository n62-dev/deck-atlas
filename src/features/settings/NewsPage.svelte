<script lang="ts">
  import { linesFor, NEWS } from '../../core/whats-new'
  import { db, live } from '../../db/database'
  import { isAdmin } from '../../db/game-admin'
  import NewsLines from '../../ui/NewsLines.svelte'

  /** "What’s new" to read again, the newest first. The admin's lines only on the admin's phone. */
  const admin = live(() => isAdmin(db))
  const day = (date: string) => new Date(`${date}T00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
</script>

{#each NEWS as entry (entry.date)}
  {@const lines = linesFor(entry, $admin ?? false)}
  {#if lines.length}
    <h2 class="kit-head">{day(entry.date)}</h2>
    <NewsLines {lines} />
  {/if}
{/each}
