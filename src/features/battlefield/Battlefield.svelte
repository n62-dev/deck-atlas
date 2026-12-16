<script lang="ts">
  import type { Preferences } from '../../core/preferences'
  import { db, live } from '../../db/database'
  import { readGroup } from '../../db/group'
  import { readDecks } from '../../db/seating'
  import type { RunningGame } from './running-game.svelte'
  import type { StartSetup } from './start-setup.svelte'
  import EndScreen from './EndScreen.svelte'
  import Start from './Start.svelte'
  import Table from './Table.svelte'
  import { keepScreenOn } from './wake-lock'

  interface Props {
    game: RunningGame
    prefs: Preferences
    onOpenSettings: () => void
    /** The start screen's table, shared with the window for a new game. */
    table: StartSetup
    onChooseGame: () => void
  }

  const { game, prefs, onOpenSettings, table, onChooseGame }: Props = $props()

  // undefined until it has been read, null without a group.
  const group = live(() => readGroup(db))
  const decks = live(() => readDecks(db))

  $effect(() => {
    if (game.running) game.save()
  })
  // Only whether a game runs, not every change of it: the lock is asked for once a game starts and let go once it ends.
  const running = $derived(game.running)
  $effect(() => {
    if (running) return keepScreenOn()
  })
</script>

<span class="sr-only" aria-live="polite" aria-atomic="true" data-game-announcement>{game.announcement}</span>

{#if game.current}
  {#if game.ready}
    {#if game.ending}
      <EndScreen {game} running={game.current} ending={game.ending} />
    {:else}
      <Table {game} running={game.current} {prefs} />
    {/if}
  {/if}
{:else if $group === null}
  <div class="flex h-full flex-col items-center justify-center px-6 text-center">
    <h1 class="text-3xl font-bold text-white">Start or join your group</h1>
    <p class="mt-2 max-w-sm text-sm text-white/55">
      The table seats players and decks from your group, so the group comes first. Do it once in Settings.
    </p>
    <button type="button" class="mt-5 min-h-11 rounded-lg bg-accent px-5 text-sm font-bold text-black" onclick={onOpenSettings}>Open Settings</button>
  </div>
{:else if $group && $decks}
  <Start {game} players={$group.players} decks={$decks} {prefs} {table} {onChooseGame} />
{/if}
