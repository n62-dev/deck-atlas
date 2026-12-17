<script lang="ts">
  import { ChevronRight } from '@lucide/svelte'

  /** A row in a list of Settings that opens a page: its name, what is chosen there if it is a setting, and "›" at the end. */
  const { label, value, onOpen }: { label: string; value?: string; onOpen: () => void } = $props()
</script>

<li class="settings-row">
  <button type="button" onclick={onOpen}>
    <span>{label}</span>
    {#if value}<span class="value">{value}</span>{/if}
    <ChevronRight size={20} aria-hidden="true" />
  </button>
</li>

<style>
  button {
    display: flex;
    width: 100%;
    min-height: inherit;
    align-items: center;
    gap: 0.5rem;
    color: white;
    text-align: left;
    overflow-wrap: anywhere;
  }

  span:first-child {
    flex: 1;
  }

  .value {
    color: var(--settings-hint);
    text-align: right;
  }

  button :global(svg) {
    flex: none;
    margin-right: -4px;
    color: var(--settings-hint);
  }
</style>
