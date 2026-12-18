<script lang="ts">
  import { Check, ChevronRight } from '@lucide/svelte'

  /**
   * A row in a list of Settings that opens a page: its name, what is chosen there if it is a setting, and "›" at the end. `note` is a
   * smaller line under the name, such as your alias under the group's. In a list of groups (et-28) `marked` puts a ✓ before the open one
   * and keeps that room free before the others; a row that can't be used now is `disabled`, without "›". `bold`: the name in bold, the open
   * group's (Norman, fb-7).
   */
  interface Props {
    label: string
    value?: string
    note?: string
    marked?: boolean
    disabled?: boolean
    bold?: boolean
    onOpen: () => void
  }

  const { label, value, note, marked, disabled = false, bold = false, onOpen }: Props = $props()
</script>

<li class="settings-row">
  <button type="button" onclick={onOpen} {disabled}
    >{#if marked !== undefined}<span class="mark">{#if marked}<Check size={18} aria-label="Open" />{/if}</span>{/if}<span class="label"><span class:bold>{label}</span>{#if note}<small>{note}</small>{/if}</span>
    {#if value}<span class="value">{value}</span>{/if}
    {#if !disabled}<ChevronRight size={20} aria-hidden="true" />{/if}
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

  .bold {
    font-weight: 700;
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

  button > :global(svg) {
    flex: none;
    margin-right: -4px;
    color: var(--settings-hint);
  }

  .mark {
    display: grid;
    flex: none;
    place-items: center;
    width: 1.25rem;
    margin-right: -0.125rem;
    color: var(--color-accent);
  }

  button:disabled {
    color: rgb(255 255 255 / 0.45);
  }
</style>
