<script lang="ts">
  import { FilePlus2, Moon, RotateCcw, Sun, Undo2 } from '@lucide/svelte'
  import type { RunningGame } from './running-game.svelte'

  interface Props {
    game: RunningGame
    onReset: () => void
    onNewGame: () => void
  }

  const { game, onReset, onNewGame }: Props = $props()

  const isNight = $derived(game.dayNight === 'night')
</script>

<div class="pointer-events-none absolute inset-x-0 top-1/2 z-50 flex -translate-y-1/2 justify-center px-2">
  <div
    class="pointer-events-auto flex items-center rounded-full border border-white/15 bg-black/65 p-1 shadow-lg backdrop-blur-md"
    role="toolbar"
    aria-label="Game controls"
  >
    <button
      type="button"
      aria-label="Undo"
      title="Undo"
      class="game-tool"
      onclick={() => game.undo()}
      disabled={!game.canUndo}
    >
      <Undo2 size={17} strokeWidth={2.25} />
    </button>
    <button type="button" aria-label="Reset life" title="Reset life" class="game-tool" onclick={onReset}>
      <RotateCcw size={17} strokeWidth={2.25} />
    </button>
    <button type="button" aria-label="New game" title="New game" class="game-tool" onclick={onNewGame}>
      <FilePlus2 size={17} strokeWidth={2.25} />
    </button>
    <span class="mx-1 h-5 w-px bg-white/15" aria-hidden="true"></span>
    <button
      type="button"
      aria-label={isNight ? 'Switch to day' : 'Switch to night'}
      title={isNight ? 'Night' : 'Day'}
      aria-pressed={isNight}
      class="game-tool {isNight ? '!bg-indigo-400/25 !text-indigo-100' : ''}"
      onclick={() => game.toggleDayNight()}
    >
      {#if isNight}
        <Moon size={17} strokeWidth={2.25} />
      {:else}
        <Sun size={17} strokeWidth={2.25} />
      {/if}
    </button>
  </div>
</div>

<style>
  .game-tool {
    display: flex;
    height: 2rem;
    width: 2rem;
    align-items: center;
    justify-content: center;
    border-radius: 9999px;
    color: rgb(255 255 255 / 0.72);
    transition: background-color 150ms, color 150ms, opacity 150ms;
  }

  .game-tool:hover,
  .game-tool:focus-visible {
    background: rgb(255 255 255 / 0.12);
    color: white;
    outline: none;
  }

  .game-tool:disabled {
    opacity: 0.28;
  }
</style>
