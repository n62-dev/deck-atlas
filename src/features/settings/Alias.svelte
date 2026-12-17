<script lang="ts">
  import { sameName } from '../../core/names'
  import type { PlayerRecord } from '../../core/records'
  import { db } from '../../db/database'
  import { addMe, chooseMe, forgetMe } from '../../db/group'
  import { closeOnBack } from '../../ui/close-on-back'
  import ConfirmDialog from '../../ui/ConfirmDialog.svelte'
  import { focusFirst } from '../../ui/focus'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'

  /**
   * Which player in the group this phone is, which makes you the owner of your decks (Norman calls it the alias, et-19). `alias` is the chosen
   * player's name, null before one is chosen: then the group's names, and "+ New alias" for someone not in the list.
   */
  const { alias, players, usingApp }: { alias: string | null; players: PlayerRecord[]; usingApp: Set<string> } = $props()

  const saving = new Attempt()
  let adding = $state(false)
  let name = $state('')
  let asking = $state<PlayerRecord | null>(null)
  const known = $derived(players.some(player => sameName(player.name, name)))
  // Back closes the form as Cancel does.
  $effect(() => (adding && alias === null ? closeOnBack(() => (adding = false)) : undefined))

  function choose(player: PlayerRecord) {
    if (usingApp.has(player.id)) asking = player
    else void saving.run(() => chooseMe(db, player.id))
  }

  function change() {
    adding = false
    void saving.run(() => forgetMe(db))
  }

  async function add(event: SubmitEvent) {
    event.preventDefault()
    if (await saving.run(() => addMe(db, name.trim()))) adding = false
  }
</script>

{#if alias !== null}
  <div class="alias">
    <h2>Alias: {alias}</h2>
    <button type="button" class="tap-area settings-button" onclick={change}>Change</button>
  </div>
{:else}
  <h2>Pick your alias</h2>
  {#if players.length === 0}
    <p>Get the group’s data first: same Wi-Fi, or open a file.</p>
  {:else}
    <div class="settings-actions">
      {#each players as player (player.id)}
        <button type="button" class="tap-area settings-button" onclick={() => choose(player)}>{player.name}</button>
      {/each}
      {#if !adding}
        <button type="button" class="tap-area settings-button" onclick={() => ((name = ''), (adding = true))}>+ New alias</button>
      {/if}
    </div>
    {#if adding}
      <form class="settings-form" onsubmit={add} use:focusFirst>
        <label for="new-alias">New alias</label>
        <div>
          <input id="new-alias" bind:value={name} maxlength="40" autocomplete="off" placeholder="Your name" />
          <button class="tap-area settings-button" disabled={!name.trim() || known}>Add</button>
          <button type="button" class="tap-area settings-button" onclick={() => (adding = false)}>Cancel</button>
        </div>
        {#if known}
          <p role="alert" class="settings-problem">Already in the list</p>
        {/if}
      </form>
    {/if}
  {/if}
{/if}
<NotSaved {saving} />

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

<style>
  /* The alias and Change on one line; Change goes under it where they don't fit side by side (Chrome's zoom, et-17). */
  .alias {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem 1rem;
    margin-top: 2rem;
  }

  /* As the other sections' headings (Settings.svelte). */
  h2 {
    min-width: 0;
    font-size: 1.125rem;
    line-height: 1.75rem;
    font-weight: 600;
    color: white;
    overflow-wrap: anywhere;
  }
</style>
