<script lang="ts">
  import type { Running } from '../../core/running'
  import PlanechaseWindow from './PlanechaseWindow.svelte'
  import type { RunningGame } from './running-game.svelte'
  import SchemeWindow from './SchemeWindow.svelte'
  import type { Place } from './table-layout'

  /** What the cards' orb (CardsOrb.svelte) opens: the schemes in Archenemy, otherwise Planechase. */
  const { game, running, places, amoled, onClose }: { game: RunningGame; running: Running; places: Place[]; amoled: boolean; onClose: () => void } = $props()
  const archenemy = $derived(running.table.first)
</script>

{#if game.schemes && archenemy !== null}
  <SchemeWindow {game} deck={game.schemes} name={game.names[archenemy] ?? `Player ${archenemy + 1}`} side={places[archenemy].side} {amoled} {onClose} />
{:else if game.planes}
  <PlanechaseWindow {game} deck={game.planes} {running} {places} {amoled} {onClose} />
{/if}
