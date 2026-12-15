<script lang="ts">
  import type { RunningGame } from './running-game.svelte'
  import SetupScreen from './SetupScreen.svelte'
  import Table from './Table.svelte'
  import { keepScreenOn } from './wake-lock'

  const { game }: { game: RunningGame } = $props()

  $effect(() => {
    if (game.running) game.save()
  })
  $effect(() => {
    if (game.running) return keepScreenOn()
  })
</script>

<span class="sr-only" aria-live="polite" aria-atomic="true" data-game-announcement>{game.announcement}</span>

{#if game.current}
  <Table {game} running={game.current} />
{:else}
  <SetupScreen lastPod={game.lastPod} onStart={(players, life) => game.start(players, life)} />
{/if}
