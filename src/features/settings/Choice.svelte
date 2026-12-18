<script lang="ts" generics="T extends string | number">
  /** A setting with a few answers side by side, one of them chosen: the kit's chips (C4, C5), a short value (3 to 6) a circle. */
  interface Props {
    label: string
    options: { value: T; label: string }[]
    value: T
    onChange: (value: T) => void
  }

  const { label, options, value, onChange }: Props = $props()
</script>

<div class="choice settings-row" role="group" aria-label={label}>
  <span>{label}</span>
  <div>
    {#each options as option (option.value)}
      <button type="button" class="kit-chip" class:circle={option.label.length <= 2} aria-pressed={value === option.value} onclick={() => onChange(option.value)}>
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
  }

  /* As high as a row, so that a label above its chips keeps clear of a "?" that reaches down from the heading above. */
  span {
    display: flex;
    align-items: center;
    max-width: 100%;
    min-height: 3rem;
  }

  /* The chips' tap areas are 48 px high (et-12): wrapped rows stand 8px apart, where the tap areas meet, and the padding keeps them inside
     the row. Circles stand 10 px apart, so that their tap areas stay apart. */
  div div {
    display: flex;
    flex: 1 1 0;
    flex-wrap: wrap;
    justify-content: flex-end;
    min-width: min-content;
    gap: 8px 10px;
    padding-block: 8px;
  }
</style>
