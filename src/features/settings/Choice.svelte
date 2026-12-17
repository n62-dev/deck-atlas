<script lang="ts" generics="T extends string | number">
  /** A setting with a few answers side by side, one of them chosen. */
  interface Props {
    label: string
    options: { value: T; label: string }[]
    value: T
    onChange: (value: T) => void
  }

  const { label, options, value, onChange }: Props = $props()
</script>

<div class="choice" role="group" aria-label={label}>
  <span>{label}</span>
  <div>
    {#each options as option (option.value)}
      <button type="button" class="tap-area" class:word={typeof option.value === 'string'} aria-pressed={value === option.value} onclick={() => onChange(option.value)}>
        {option.label}
      </button>
    {/each}
  </div>
</div>

<style>
  /* The label keeps its line; the chips go under it where even the widest of them doesn't fit beside it (Chrome's zoom, et-17). */
  .choice {
    display: flex;
    flex-wrap: wrap;
    min-height: 3rem;
    align-items: center;
    justify-content: space-between;
    gap: 0 1rem;
    border-bottom: 1px solid rgb(255 255 255 / 0.08);
    font-size: 0.875rem;
    color: white;
  }

  /* As high as a row, so that a label above its chips keeps clear of a "?" that reaches down from the heading above. */
  span {
    display: flex;
    align-items: center;
    max-width: 100%;
    min-height: 3rem;
  }

  /* The chips' tap areas are 48 px high (et-12): wrapped rows stand 12px apart, and the padding keeps them inside the row. */
  div div {
    display: flex;
    flex: 1 1 0;
    flex-wrap: wrap;
    justify-content: flex-end;
    min-width: min-content;
    gap: 0.75rem 0.5rem;
    padding-block: 6px;
  }

  button {
    min-width: 2.75rem;
    min-height: 2.25rem;
    border: 1px solid rgb(255 255 255 / 0.15);
    border-radius: 0.5rem;
    background: none;
    color: white;
    font-weight: 600;
    white-space: nowrap;
  }

  .word {
    padding: 0 0.75rem;
  }

  button[aria-pressed='true'] {
    border-color: var(--color-accent);
    background: var(--color-accent);
    color: black;
  }
</style>
