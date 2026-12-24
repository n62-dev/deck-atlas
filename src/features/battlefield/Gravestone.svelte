<script lang="ts">
  import type { KnockOutHow } from '../../core/timeline'
  import { GRAVES, type Epitaph } from './gravestone'
  import './gravestone.css'
  import TapButton from './TapButton.svelte'

  interface Props {
    name: string
    out: { turn: number; how: KnockOutHow }
    epitaph: Epitaph
    onBackIn: () => void
  }

  const { name, out, epitaph, onBackIn }: Props = $props()

  const Symbol = $derived(GRAVES[out.how].icon)
  const cause = $derived(epitaph.how.charAt(0).toUpperCase() + epitaph.how.slice(1))
</script>

<div class="gone" role="group" aria-label="{name}, out in turn {out.turn}, {epitaph.how}">
  <div class="stone"><Symbol aria-hidden="true" /><b>{name}</b><small>turn {out.turn}</small></div>
  <div class="epitaph">
    <strong>{cause}</strong>
    <p>{epitaph.line}</p>
    <TapButton class="tap-area" onTap={onBackIn}>Back in</TapButton>
  </div>
</div>
