<script lang="ts">
  import Sheet from './Sheet.svelte'

  interface Props {
    life: number
    count: number
    onChange: (life: number) => void
    onClose: () => void
  }

  const { life, count, onChange, onClose }: Props = $props()

  /** Any whole number from 1 to 999. */
  const set = (value: number) => onChange(Math.min(999, Math.max(1, Math.round(value) || 40)))
</script>

<Sheet title="Starting life" {count} upright {onClose}>
  <div class="life">
    <button type="button" aria-label="5 less" onclick={() => set(life - 5)}>−</button>
    <input type="number" inputmode="numeric" min="1" max="999" value={life} aria-label="Starting life" onchange={event => set(event.currentTarget.valueAsNumber)} />
    <button type="button" aria-label="5 more" onclick={() => set(life + 5)}>+</button>
  </div>
  <div class="list four">
    {#each [20, 30, 40, 60] as n (n)}
      <button type="button" class="item" onclick={() => { set(n); onClose() }}>{n}</button>
    {/each}
  </div>
  <p class="note">Tap the number to type any amount.</p>
</Sheet>
