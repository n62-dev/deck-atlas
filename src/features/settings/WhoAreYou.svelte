<script lang="ts">
  import type { PlayerRecord } from '../../core/records'
  import { db } from '../../db/database'
  import { addMe, chooseMe } from '../../db/group'
  import ConfirmDialog from '../../ui/ConfirmDialog.svelte'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'

  const { players }: { players: PlayerRecord[] } = $props()

  const saving = new Attempt()
  let name = $state('')
  let asking = $state<PlayerRecord | null>(null)
  const known = $derived(players.some(player => player.name.toLowerCase() === name.trim().toLowerCase()))

  function choose(player: PlayerRecord) {
    if (player.usesApp) asking = player
    else void saving.run(() => chooseMe(db, player.id))
  }

  async function add(event: SubmitEvent) {
    event.preventDefault()
    await saving.run(() => addMe(db, name.trim()))
  }
</script>

<h2>Who are you?</h2>
{#if players.length === 0}
  <p>First get your group’s data: open the app on the same Wi-Fi as someone who has it, or open their file below.</p>
{:else}
  <p>Only you can change your decks then.</p>
  <div class="mt-3 flex flex-wrap gap-2">
    {#each players as player (player.id)}
      <button type="button" class="settings-button" onclick={() => choose(player)}>{player.name}</button>
    {/each}
  </div>
  <form class="settings-form" onsubmit={add}>
    <label for="new-name">Not in the list?</label>
    <div>
      <input id="new-name" bind:value={name} maxlength="40" autocomplete="off" placeholder="Your name" />
      <button class="settings-button" disabled={!name.trim() || known}>Add me</button>
    </div>
    {#if known}
      <p role="alert" class="settings-problem">This name is already in the list. Tap it there.</p>
    {/if}
  </form>
  <NotSaved {saving} />
{/if}

{#if asking}
  {@const player = asking}
  <ConfirmDialog
    title={`Are you ${player.name}?`}
    message={`${player.name} already uses the app on another phone. This is right if you have a new phone.`}
    confirmLabel="That’s me"
    onCancel={() => (asking = null)}
    onConfirm={() => {
      asking = null
      void saving.run(() => chooseMe(db, player.id))
    }}
  />
{/if}
