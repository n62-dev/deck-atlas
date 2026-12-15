<script lang="ts">
  import ConfirmDialog from '../../ui/ConfirmDialog.svelte'
  import CommanderDamageMenu from './CommanderDamageMenu.svelte'
  import GameToolbar from './GameToolbar.svelte'
  import { GRID_COLUMNS, seatsFor } from './layout'
  import PlayerCounter from './PlayerCounter.svelte'
  import PlayerDetail from './PlayerDetail.svelte'
  import type { RunningGame } from './running-game.svelte'

  const { game }: { game: RunningGame } = $props()

  type Panel = { type: 'detail' | 'damage'; playerId: number } | { type: 'reset' | 'new' }
  let panel = $state<Panel | null>(null)
  const closePanel = () => (panel = null)

  const seats = $derived(seatsFor(game.players.length))
  const panelIndex = $derived.by(() => {
    const open = panel
    return open && 'playerId' in open ? game.players.findIndex(player => player.id === open.playerId) : -1
  })
  const panelPlayer = $derived(game.players[panelIndex])
  const panelRotate = $derived(seats[panelIndex]?.rotate ?? false)

  const opponentsOf = (id: number) => game.players.filter(player => player.id !== id)
</script>

<div class="relative h-full w-full">
  <div
    class="grid h-full w-full auto-rows-fr"
    style:grid-template-columns="repeat({GRID_COLUMNS}, minmax(0, 1fr))"
  >
    {#each game.players as player, i (player.id)}
      <div class="min-h-0" style:grid-column="span {seats[i].columns}">
        <PlayerCounter
          {player}
          rotate={seats[i].rotate}
          opponents={opponentsOf(player.id)}
          isMonarch={game.monarchId === player.id}
          isInitiative={game.initiativeId === player.id}
          onChange={delta => game.changeLife(player.id, delta)}
          onOpenDetail={() => (panel = { type: 'detail', playerId: player.id })}
          onQuickDamage={(opponentId, delta) => game.changeCommanderDamage(player.id, opponentId, delta)}
          onOpenDamageMenu={() => (panel = { type: 'damage', playerId: player.id })}
        />
      </div>
    {/each}
  </div>

  <div
    class="pointer-events-none absolute inset-0 z-30 transition-colors duration-700"
    style:background-color={game.dayNight === 'night' ? 'rgba(30, 27, 75, 0.45)' : 'transparent'}
  ></div>

  <GameToolbar {game} onReset={() => (panel = { type: 'reset' })} onNewGame={() => (panel = { type: 'new' })} />

  {#if panel?.type === 'detail' && panelPlayer}
    {@const id = panelPlayer.id}
    <PlayerDetail
      player={panelPlayer}
      opponents={opponentsOf(id)}
      rotate={panelRotate}
      isMonarch={game.monarchId === id}
      isInitiative={game.initiativeId === id}
      onClose={closePanel}
      onLifeChange={delta => game.changeLife(id, delta)}
      onPoisonChange={delta => game.changePoison(id, delta)}
      onCommanderDamageChange={(opponentId, delta) => game.changeCommanderDamage(id, opponentId, delta)}
      onCommanderTaxChange={(commanderIndex, delta) => game.changeCommanderTax(id, commanderIndex, delta)}
      onRename={name => game.rename(id, name)}
      onCommandersChange={cards => game.setCommanders(id, cards)}
      onSetMonarch={() => game.toggleMonarch(id)}
      onSetInitiative={() => game.toggleInitiative(id)}
    />
  {:else if panel?.type === 'damage' && panelPlayer}
    {@const id = panelPlayer.id}
    <CommanderDamageMenu
      player={panelPlayer}
      opponents={opponentsOf(id)}
      rotate={panelRotate}
      onClose={closePanel}
      onQuickDamage={(opponentId, delta) => game.changeCommanderDamage(id, opponentId, delta)}
    />
  {:else if panel?.type === 'reset'}
    <ConfirmDialog
      title="Reset this game?"
      message="Return every player to {game.startingLife} life and clear counters, commander damage, commander tax, roles, and day/night."
      confirmLabel="Reset game"
      onCancel={closePanel}
      onConfirm={() => {
        closePanel()
        game.reset()
      }}
    />
  {:else if panel?.type === 'new'}
    <ConfirmDialog
      title="Start a new game?"
      message="End this game and return to setup. The current game state will be cleared."
      confirmLabel="New game"
      destructive
      onCancel={closePanel}
      onConfirm={() => {
        closePanel()
        game.end()
      }}
    />
  {/if}
</div>
