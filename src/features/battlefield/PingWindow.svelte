<script lang="ts">
  import { X } from '@lucide/svelte'
  import { gainsOf } from '../../core/ping'
  import type { Table } from '../../core/table'
  import HoldButton from '../../ui/HoldButton.svelte'
  import Overlay from '../../ui/Overlay.svelte'
  import './player-window.css'
  import type { RunningGame } from './running-game.svelte'
  import { FACING, type Place } from './table-layout'
  import TapButton from './TapButton.svelte'

  interface Props {
    game: RunningGame
    table: Table
    /** Whose turn it is: everyone else loses the life. */
    index: number
    places: Place[]
    onClose: () => void
  }

  const { game, table, index, places, onClose }: Props = $props()

  /** Held on the ping orb: how much each opponent loses, and whether it is a drain, which gives it back once or for every opponent. */
  let amount = $state(1)
  const add = (delta: number) => (amount = Math.min(Math.max(amount + delta, 1), 999))
  const side = $derived(places[index].side)
  function ping(gain: number) {
    game.ping(index, amount, gain)
    onClose()
  }
</script>

<Overlay {onClose}>
  <div class="pw {side}" style:--turn="{FACING[side]}deg" role="dialog" aria-modal="true" aria-label="Ping">
    <div class="head">
      <h2>{game.teamName(index)}</h2>
      <p></p>
      <TapButton class="tap-area round" aria-label="Close" onTap={onClose}><X /></TapButton>
    </div>
    <div class="body">
      <div class="panel ping">
        <h3>Each opponent loses</h3>
        <div class="row">
          <HoldButton class="step" aria-label="Less" onPress={by => add(-by)}>−</HoldButton>
          <b data-panel-value>{amount}</b>
          <HoldButton class="step" aria-label="More" onPress={add}>+</HoldButton>
        </div>
        <div class="row outs">
          <TapButton class="pill main" onTap={() => ping(0)}>Ping</TapButton>
          {#each gainsOf(table, index, amount) as gain (gain)}
            <TapButton class="pill" onTap={() => ping(gain)}>Drain, gain {gain}</TapButton>
          {/each}
        </div>
      </div>
    </div>
  </div>
</Overlay>
