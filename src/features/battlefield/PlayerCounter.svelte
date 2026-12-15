<script lang="ts">
  import { onDestroy } from 'svelte'
  import { MoreHorizontal } from '@lucide/svelte'
  import { isPlayerLethal } from '../../core/game'
  import type { Player } from '../../core/types'
  import CommanderDamageButtons from './CommanderDamageButtons.svelte'
  import CornerButton from './CornerButton.svelte'
  import HoldButton from './HoldButton.svelte'
  import PlayerReadout from './PlayerReadout.svelte'

  interface Props {
    player: Player
    rotate: boolean
    opponents: Player[]
    isMonarch: boolean
    isInitiative: boolean
    onChange: (delta: number) => void
    onOpenDetail: () => void
    onQuickDamage: (opponentId: number, delta: number) => void
    onOpenDamageMenu: () => void
  }

  const {
    player,
    rotate,
    opponents,
    isMonarch,
    isInitiative,
    onChange,
    onOpenDetail,
    onQuickDamage,
    onOpenDamageMenu,
  }: Props = $props()

  let flashDelta = $state<number | null>(null)
  let flashTimeout: ReturnType<typeof setTimeout>
  onDestroy(() => clearTimeout(flashTimeout))

  function bump(delta: number) {
    onChange(delta)
    flashDelta = delta
    clearTimeout(flashTimeout)
    flashTimeout = setTimeout(() => (flashDelta = null), 360)
  }

  const highestTax = $derived(Math.max(0, ...player.commanderTax))
</script>

<div
  data-player-id={player.id}
  class="player-counter relative flex h-full w-full flex-row overflow-hidden border-4"
  class:is-lethal={isPlayerLethal(player)}
  style:background={player.color}
  style:border-color={player.color}
  style:container-type="size"
  class:rotate-180={rotate}
>
  {#if player.commanders.length > 0}
    <div class="pointer-events-none absolute inset-0 flex">
      {#each player.commanders as commander (commander.name)}
        <div class="flex-1 bg-cover bg-center" style:background-image="url('{commander.imageUrl}')"></div>
      {/each}
    </div>
    <div
      class="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.34),rgba(0,0,0,0.56))]"
    ></div>
  {/if}

  <div class="pointer-events-none absolute inset-y-3 left-1/2 w-px -translate-x-1/2 bg-white/10"></div>

  <HoldButton
    aria-label="Decrease {player.name}'s life"
    class="flex-1 active:bg-black/10"
    onPress={amount => bump(-amount)}
  />
  <HoldButton
    aria-label="Increase {player.name}'s life"
    class="flex-1 active:bg-white/10"
    onPress={amount => bump(amount)}
  />

  <CornerButton
    label="Open details for {player.name}{highestTax > 0 ? `, highest commander tax ${highestTax}` : ''}"
    corner="right"
    badge={highestTax > 0 ? `+${highestTax}` : undefined}
    badgeClass="bg-cyan-700"
    onclick={onOpenDetail}
  >
    <MoreHorizontal size={17} strokeWidth={2.25} />
  </CornerButton>

  <CommanderDamageButtons {player} {opponents} {onQuickDamage} onOpenMenu={onOpenDamageMenu} />

  <PlayerReadout {player} {isMonarch} {isInitiative} {flashDelta} />
</div>

<style>
  .player-counter {
    box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.08);
  }

  .player-counter.is-lethal {
    box-shadow: inset 0 0 0 3px rgb(248 113 113 / 0.9), inset 0 0 3rem rgb(127 29 29 / 0.42);
  }
</style>
