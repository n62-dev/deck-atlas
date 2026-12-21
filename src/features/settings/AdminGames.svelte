<script lang="ts">
  import { db, live } from '../../db/database'
  import { deleteGameForGood, readBinnedGames, restoreGame, type BinnedGame } from '../../db/game-admin'
  import ConfirmDialog from '../../ui/ConfirmDialog.svelte'
  import { dayOf } from '../../ui/when'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'

  /**
   * "Deleted games" in the admin panel (docs/members-design.md section 1): the admin's device brings a game back out of the bin, or deletes it for good (nothing counts on it after). A game
   * goes to the bin from its own page in Chronicle, on the admin's device only.
   */
  const games = live(() => readBinnedGames(db))
  let deleting = $state<BinnedGame | null>(null)
  let note = $state('')
  const saving = new Attempt()
  const named = (game: BinnedGame) => `Game ${dayOf(new Date(game.playedAt))}, ${game.result}`

  async function act(game: BinnedGame, what: 'back' | 'gone') {
    deleting = null
    note = ''
    if (await saving.run(() => (what === 'back' ? restoreGame(db, game.id) : deleteGameForGood(db, game.id)))) note = `${named(game)} ${what === 'back' ? 'is back' : 'was deleted for good'}.`
  }
</script>

{#if note}<div role="status" class="settings-result"><span>{note}</span></div>{/if}
<div class="adm-card">
  {#each $games ?? [] as game (game.id)}
    <div class="adm-row">
      <span class="grow"><b>{named(game)}</b></span>
      <button type="button" class="kit-button" onclick={() => void act(game, 'back')}>Restore</button>
      <button type="button" class="kit-button red" onclick={() => (deleting = game)}>Delete for good</button>
    </div>
  {:else}
    <p>No deleted games.</p>
  {/each}
</div>
<NotSaved {saving} />

{#if deleting}
  <ConfirmDialog
    title="Delete for good"
    message="{named(deleting)} is gone from every device. It can’t be brought back."
    confirmLabel="Delete for good"
    destructive
    onCancel={() => (deleting = null)}
    onConfirm={() => void act(deleting!, 'gone')}
  />
{/if}
