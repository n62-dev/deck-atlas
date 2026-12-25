<script lang="ts">
  import HoldButton from '../../ui/HoldButton.svelte'
  import TapButton from './TapButton.svelte'

  /**
   * The counters on the card in the window (planechase.css): there is no paper card on the table to put a die on. A tap adds one, holding
   * corrects them. `name`: "scroll", "doom".
   */
  const { name, count, onSet }: { name: string; count: number; onSet: (count: number) => void } = $props()
  let correcting = $state(false)
</script>

{#if correcting}
  <div class="correct">
    <HoldButton class="step" aria-label="Fewer {name} counters" onPress={amount => onSet(count - amount)}>−</HoldButton>
    <b>{count}</b>
    <HoldButton class="step" aria-label="More {name} counters" onPress={amount => onSet(count + amount)}>+</HoldButton>
    <TapButton class="pill" onTap={() => (correcting = false)}>Done</TapButton>
  </div>
{:else}
  <TapButton class="counter" onTap={() => onSet(count + 1)} onHold={() => (correcting = true)}>
    <b>{count}</b>{name} counter{count === 1 ? '' : 's'}
  </TapButton>
{/if}
