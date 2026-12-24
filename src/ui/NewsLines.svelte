<script lang="ts">
  import type { NewsLine } from '../core/whats-new'

  /** What an update brought, line by line, the admin's last under their own head (docs/ui-kit.md, "News"): in the window "What’s new" and on its page in Settings. */
  const { lines }: { lines: NewsLine[] } = $props()
  const everyone = $derived(lines.filter(line => !line.admin))
  const admin = $derived(lines.filter(line => line.admin))
</script>

{#snippet list(shown: NewsLine[])}
  <ul>
    {#each shown as { text, where } (text)}
      <li>{text}{#if where}<small>{where}</small>{/if}</li>
    {/each}
  </ul>
{/snippet}

{#if everyone.length}{@render list(everyone)}{/if}
{#if admin.length}
  <h3 class="kit-head">For the admin</h3>
  {@render list(admin)}
{/if}

<style>
  ul {
    display: grid;
    gap: 10px;
  }
  li {
    font-size: 15px;
    font-weight: 600;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  small {
    display: block;
    color: var(--soft);
    font-size: 13px;
    font-weight: 400;
  }
  h3 {
    margin: 16px 0 8px;
  }
</style>
