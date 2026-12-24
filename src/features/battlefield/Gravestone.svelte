<script lang="ts">
  import type { KnockOutHow } from '../../core/timeline'
  import { HOW } from '../../ui/game-words'
  import { GRAVES } from './gravestone'
  import './gravestone.css'
  import TapButton from './TapButton.svelte'

  interface Props {
    name: string
    out: { turn: number; how: KnockOutHow }
    line: string
    onBackIn: () => void
  }

  const { name, out, line, onBackIn }: Props = $props()

  const Symbol = $derived(GRAVES[out.how].icon)
  const cause = $derived(HOW[out.how][0].toUpperCase() + HOW[out.how].slice(1))
</script>

<div class="gone" role="group" aria-label="{name}, out in turn {out.turn}, {HOW[out.how]}">
  <div class="stone"><Symbol aria-hidden="true" /><b>{name}</b><small>turn {out.turn}</small></div>
  <div class="epitaph">
    <strong>{cause}</strong>
    <p>{line}</p>
    <TapButton class="tap-area" onTap={onBackIn}>Back in</TapButton>
  </div>
</div>
