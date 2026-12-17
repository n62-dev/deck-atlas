<script lang="ts">
  import { ChevronRight } from '@lucide/svelte'

  /**
   * A row in a list of Settings that opens a page: its name, what is chosen there if it is a setting, and "›" at the end. `note` is a
   * smaller line under the name, such as your alias under the group's.
   */
  const { label, value, note, onOpen }: { label: string; value?: string; note?: string; onOpen: () => void } = $props()
</script>

<li class="settings-row">
  <button type="button" onclick={onOpen}>
    <span class="label">{label}{#if note}<small>{note}</small>{/if}</span>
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

  .label {
    flex: 1;
  }

  small {
    display: block;
    padding-bottom: 0.375rem;
    font-size: 0.875rem;
    line-height: 1.25rem;
    color: var(--settings-hint);
  }

  /* With a note, the name stands a little lower than alone, so the two lines sit in the middle of the row. */
  .label:has(small) {
    padding-top: 0.375rem;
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
