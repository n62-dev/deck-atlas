<script lang="ts">
  import { MAX_STARTING_LIFE, toStartingLife } from '../../core/preferences'
  import Sheet from './Sheet.svelte'

  interface Props {
    life: number
    count: number
    onChange: (life: number) => void
    onClose: () => void
  }

  const { life, count, onChange, onClose }: Props = $props()

  const set = (value: number) => onChange(toStartingLife(value, life))
</script>

<Sheet title="Starting life" {count} upright {onClose}>
  <div class="life">
    <button type="button" aria-label="5 less" onclick={() => set(life - 5)}>−</button>
    <input type="number" inputmode="numeric" min="1" max={MAX_STARTING_LIFE} value={life} aria-label="Starting life"
      onchange={event => { const next = toStartingLife(event.currentTarget.valueAsNumber, life); event.currentTarget.value = String(next); onChange(next) }} />
    <button type="button" aria-label="5 more" onclick={() => set(life + 5)}>+</button>
  </div>
  <div class="list four">
    {#each [20, 30, 40, 60] as n (n)}
      <button type="button" class="item" onclick={() => { set(n); onClose() }}>{n}</button>
    {/each}
  </div>
  <p class="note">Tap the number to type any amount.</p>
</Sheet>
