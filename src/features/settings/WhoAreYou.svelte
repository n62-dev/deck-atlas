<script lang="ts">
  import { sameName } from '../../core/names'
  import type { PlayerRecord } from '../../core/records'
  import { db } from '../../db/database'
  import { addMe, chooseMe } from '../../db/group'
  import ConfirmDialog from '../../ui/ConfirmDialog.svelte'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'

  const { players, usingApp }: { players: PlayerRecord[]; usingApp: Set<string> } = $props()

  const saving = new Attempt()
  let name = $state('')
  let asking = $state<PlayerRecord | null>(null)
  const known = $derived(players.some(player => sameName(player.name, name)))

  function choose(player: PlayerRecord) {
    if (usingApp.has(player.id)) asking = player
    else void saving.run(() => chooseMe(db, player.id))
  }

  async function add(event: SubmitEvent) {
    event.preventDefault()
    await saving.run(() => addMe(db, name.trim()))
  }
</script>

<h2>Who are you?</h2>
{#if players.length === 0}
  <p>Get the group’s data first: same Wi-Fi, or open a file.</p>
{:else}
  <div class="mt-3 flex flex-wrap gap-2">
    {#each players as player (player.id)}
      <button type="button" class="tap-area settings-button" onclick={() => choose(player)}>{player.name}</button>
    {/each}
  </div>
  <form class="settings-form" onsubmit={add}>
    <label for="new-name">Not in the list?</label>
    <div>
      <input id="new-name" bind:value={name} maxlength="40" autocomplete="off" placeholder="Your name" />
      <button class="tap-area settings-button" disabled={!name.trim() || known}>Add me</button>
    </div>
    {#if known}
      <p role="alert" class="settings-problem">Already in the list</p>
    {/if}
  </form>
  <NotSaved {saving} />
{/if}

{#if asking}
  {@const player = asking}
  <ConfirmDialog
    title={`Are you ${player.name}?`}
    message={`${player.name} already uses another phone. Only if this is their new one.`}
    confirmLabel="That’s me"
    onCancel={() => (asking = null)}
    onConfirm={() => {
      // Read the id before closing: `player` is `asking`, which is null once the dialog closes.
      const id = player.id
      asking = null
      void saving.run(() => chooseMe(db, id))
    }}
  />
{/if}
