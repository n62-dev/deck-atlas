<script lang="ts">
  import { Swords } from '@lucide/svelte'
  import { worstCommanderDamage } from '../../core/game'
  import type { Player } from '../../core/types'
  import CornerButton from './CornerButton.svelte'
  import HoldButton from './HoldButton.svelte'

  interface Props {
    player: Player
    opponents: Player[]
    onQuickDamage: (opponentId: number, delta: number) => void
    onOpenMenu: () => void
  }

  const { player, opponents, onQuickDamage, onOpenMenu }: Props = $props()

  const worst = $derived(worstCommanderDamage(player))
</script>

<!-- A wide tile has a button per opponent; a narrow one has a single button that opens the menu. -->
<div
  class="per-opponent absolute bottom-2 left-2 max-w-[calc(100%-3rem)] gap-1.5 rounded-full border border-white/15 bg-black/50 p-1.5 shadow-md backdrop-blur"
>
  {#each opponents as opponent (opponent.id)}
    {@const damage = player.commanderDamage[opponent.id] ?? 0}
    {@const thumbnail = opponent.commanders[0]?.imageUrl}
    <HoldButton
      aria-label="Deal commander damage from {opponent.name}"
      class="relative flex h-8 w-8 flex-shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white/80 bg-cover bg-center text-xs font-bold text-white shadow-[0_0_0_1px_rgba(0,0,0,0.6)]"
      style="background-color: {opponent.color};{thumbnail ? ` background-image: url('${thumbnail}')` : ''}"
      onPress={amount => onQuickDamage(opponent.id, amount)}
    >
      {#if damage > 0}
        <span class="flex h-full w-full items-center justify-center rounded-full bg-black/55">{damage}</span>
      {/if}
    </HoldButton>
  {/each}
</div>

<div class="menu">
  <CornerButton
    label="Assign commander damage"
    corner="left"
    badge={worst > 0 ? String(worst) : undefined}
    badgeClass={worst >= 21 ? 'bg-red-600' : 'bg-orange-600'}
    onclick={onOpenMenu}
  >
    <Swords size={16} strokeWidth={2.25} />
  </CornerButton>
</div>

<style>
  .per-opponent {
    display: none;
  }

  .menu {
    display: contents;
  }

  @container (min-width: 16rem) {
    .per-opponent {
      display: flex;
    }

    .menu {
      display: none;
    }
  }
</style>
