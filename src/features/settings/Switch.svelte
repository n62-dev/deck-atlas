<script lang="ts">
  import type { Snippet } from 'svelte'

  /**
   * A setting that is on or off. A "?" (`help`) stands beside the label, so the switch stays in line with the others (et-20); then only the
   * switch itself toggles, since a button can't hold another. Greyed out (`disabled`), `note` says why.
   */
  interface Props {
    label: string
    checked: boolean
    onChange: (checked: boolean) => void
    help?: Snippet
    disabled?: boolean
    note?: string
  }

  const { label, checked, onChange, help, disabled = false, note }: Props = $props()
</script>

{#if help}
  <div class="switch settings-row" class:disabled class:noted={note}>
    <span>{label}</span>
    {@render help()}
    <button type="button" role="switch" aria-checked={checked} aria-label={label} {disabled} onclick={() => onChange(!checked)}>
      <i aria-hidden="true"></i>
    </button>
  </div>
{:else}
  <button type="button" role="switch" aria-checked={checked} class="switch settings-row" class:disabled class:noted={note} {disabled} onclick={() => onChange(!checked)}>
    <span>{label}</span>
    <i aria-hidden="true"></i>
  </button>
{/if}
{#if note}
  <div class="note">{note}</div>
{/if}

<style>
  .switch {
    display: flex;
    width: 100%;
    align-items: center;
    gap: 0 0.25rem;
    color: white;
    text-align: left;
  }

  span {
    flex: 0 1 auto;
    margin-right: auto;
  }

  /* With a "?", the label and the "?" go first, the switch last; its tap area is as high as the row. */
  div > span {
    margin-right: 0;
  }

  div button {
    display: grid;
    flex: none;
    place-items: center end;
    min-width: 4rem;
    min-height: 3rem;
    margin-left: auto;
  }

  /* Greyed out; a "?" beside it still reads. */
  .disabled > span,
  .disabled i {
    opacity: 0.4;
  }

  /* The line under a greyed-out switch, why it is greyed out; the row's line goes under it. */
  .switch.noted {
    border-bottom-color: transparent;
  }

  .note {
    padding-bottom: 0.75rem;
    border-bottom: 1px solid var(--settings-line);
    font-size: 0.875rem;
    line-height: 1.25rem;
    color: var(--settings-hint);
  }

  i {
    position: relative;
    flex: none;
    width: 2.5rem;
    height: 1.5rem;
    margin-left: 0.75rem;
    border-radius: 999px;
    background: rgb(255 255 255 / 0.2);
    transition: background 0.15s;
  }

  i::after {
    content: '';
    position: absolute;
    top: 0.25rem;
    left: 0.25rem;
    width: 1rem;
    height: 1rem;
    border-radius: 50%;
    background: white;
    transition: translate 0.15s;
  }

  [aria-checked='true'] i {
    background: var(--color-accent);
  }

  [aria-checked='true'] i::after {
    translate: 1rem 0;
    background: var(--on-strong);
  }
</style>
