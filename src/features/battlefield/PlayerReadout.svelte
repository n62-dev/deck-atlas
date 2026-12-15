<script lang="ts">
  import { Crown, KeyRound, Minus, Plus, Skull, Swords } from '@lucide/svelte'
  import { worstCommanderDamage } from '../../core/game'
  import type { Player } from '../../core/types'

  interface Props {
    player: Player
    isMonarch: boolean
    isInitiative: boolean
    /** The life change being shown, or null when nothing just changed. */
    flashDelta: number | null
  }

  const { player, isMonarch, isInitiative, flashDelta }: Props = $props()

  const commanderDamage = $derived(worstCommanderDamage(player))
  const lifeDigits = $derived(player.life.toString().replace('-', '').length)
  const lifeFontSize = $derived(
    lifeDigits >= 3
      ? 'clamp(1.5rem, min(20cqw, 24cqh), 3.25rem)'
      : 'clamp(2rem, min(25cqw, 30cqh), 4.5rem)'
  )
  const pmIconSize = 'clamp(1rem, min(11cqw, 16cqh), 2rem)'
</script>

<!-- What a player's tile shows: name, status and life. It takes no taps; the buttons lie underneath. -->
<div class="counter-readout pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-0.5 px-1">
  <div data-player-meta class="player-meta-row">
    <span
      data-player-name
      class="player-name block h-5 min-w-0 max-w-[78%] shrink overflow-hidden px-1 text-xs leading-5 font-semibold text-ellipsis whitespace-nowrap text-white/70 uppercase sm:text-sm"
    >
      {player.name}
    </span>
    <div
      data-player-status
      class="status-row flex h-6 max-w-[calc(100%-0.5rem)] shrink-0 items-center gap-1 overflow-hidden text-[10px] font-semibold sm:text-xs"
    >
      {#if isMonarch}
        <span class="status-chip bg-amber-900/75 text-amber-200" title="Monarch">
          <Crown size={12} strokeWidth={2.25} />
        </span>
      {/if}
      {#if isInitiative}
        <span class="status-chip bg-violet-900/75 text-violet-200" title="Initiative">
          <KeyRound size={12} strokeWidth={2.25} />
        </span>
      {/if}
      {#if player.poison > 0}
        <span class="status-chip bg-emerald-900/75 text-emerald-200" title="Poison counters">
          <Skull size={11} strokeWidth={2.25} /> {player.poison}
        </span>
      {/if}
      {#if commanderDamage > 0}
        <span
          class="status-chip {commanderDamage >= 21
            ? 'bg-red-900/80 text-red-300'
            : 'bg-orange-900/70 text-orange-300'}"
          title="Highest commander damage"
        >
          <Swords size={11} strokeWidth={2.25} /> {commanderDamage}
        </span>
      {/if}
    </div>
  </div>
  <div
    data-life-row
    class="life-row grid w-full grid-cols-[minmax(1.25rem,1fr)_auto_minmax(1.25rem,1fr)] items-center gap-1"
  >
    <span class="flex justify-end text-white/45 drop-shadow-lg" style:font-size={pmIconSize}>
      <Minus size="1em" strokeWidth={2.5} />
    </span>
    <span
      data-life-total
      class="life-total min-w-0 text-center leading-none font-bold text-white drop-shadow-lg tabular-nums"
      class:life-increase={flashDelta !== null && flashDelta > 0}
      class:life-decrease={flashDelta !== null && flashDelta < 0}
      style:font-size={lifeFontSize}
    >
      {player.life}
    </span>
    <span class="flex justify-start text-white/45 drop-shadow-lg" style:font-size={pmIconSize}>
      <Plus size="1em" strokeWidth={2.5} />
    </span>
  </div>
</div>

<style>
  .counter-readout {
    padding-top: 0.5rem;
    padding-bottom: 4rem;
  }

  .player-meta-row {
    display: contents;
  }

  .player-name {
    order: 1;
  }

  .life-row {
    order: 2;
  }

  .status-row {
    order: 3;
  }

  .life-total {
    transition: color 120ms ease, transform 120ms ease, filter 120ms ease;
  }

  .life-total.life-increase {
    color: rgb(134 239 172);
    filter: drop-shadow(0 0 0.6rem rgb(34 197 94 / 0.7));
    transform: scale(1.08);
  }

  .life-total.life-decrease {
    color: rgb(252 165 165);
    filter: drop-shadow(0 0 0.6rem rgb(239 68 68 / 0.7));
    transform: scale(1.08);
  }

  .status-chip {
    display: inline-flex;
    height: 1.25rem;
    flex-shrink: 0;
    align-items: center;
    gap: 0.2rem;
    border-radius: 9999px;
    padding: 0 0.4rem;
  }

  @media (orientation: landscape) and (max-height: 30rem) {
    .counter-readout {
      padding-top: 1.25rem;
    }

    .life-row {
      order: 1;
    }

    .player-meta-row {
      order: 2;
      display: flex;
      height: 1.5rem;
      width: calc(100% - 0.5rem);
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      gap: 0.25rem;
    }
  }
</style>
