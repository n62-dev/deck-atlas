<script lang="ts">
  import { Check, Pencil } from '@lucide/svelte'
  import type { Snippet } from 'svelte'
  import { sameName } from '../../core/names'
  import type { PlayerRecord } from '../../core/records'
  import { db } from '../../db/database'
  import { changeMe } from '../../db/group'
  import { closeOnBack } from '../../ui/close-on-back'
  import ConfirmDialog from '../../ui/ConfirmDialog.svelte'
  import { focusFirst } from '../../ui/focus'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'

  /**
   * Which player in the group this phone is, which makes you the owner of your decks (Norman calls it the alias, et-19). `alias` is the
   * chosen player's id, null before one is chosen. Then, and after the pencil: the group's names in a plain list, one per line; a tap marks
   * one and "That’s me" takes it (et-26). It stays trust, as everything in a group (docs/data-and-sync.md): a name already picked on another
   * phone says so quietly, and taking it asks first, since one person may use several phones. `getData` is the way to the group's data
   * before its names have arrived, kept while they arrive, so what it says stays in view.
   */
  interface Props {
    alias: string | null
    players: PlayerRecord[]
    otherPhones: Map<string, number>
    getData: Snippet<[boolean]>
  }

  const { alias, players, otherPhones, getData }: Props = $props()

  const saving = new Attempt()
  /** The list is open to change the alias; before one is chosen it is always open. */
  let changing = $state(false)
  let marked = $state<string | null>(null)
  let adding = $state(false)
  let name = $state('')
  let asking = $state<PlayerRecord | null>(null)
  const picking = $derived(alias === null || changing)
  // The name typed is in the list already: it can be marked instead (et-30).
  const existing = $derived(players.find(player => sameName(player.name, name)) ?? null)
  const known = $derived(existing !== null)
  const phonesOf = (player: PlayerRecord) => otherPhones.get(player.id) ?? 0
  const aliasName = $derived(players.find(player => player.id === alias)?.name ?? '')
  // Back closes the field for a new alias, then the list, as Cancel does; before an alias is chosen the list stays.
  $effect(() => (changing ? closeOnBack(close) : undefined))
  $effect(() => (adding ? closeOnBack(() => (adding = false)) : undefined))

  function open() {
    marked = alias
    changing = true
  }

  function close() {
    changing = false
    adding = false
  }

  function takeMarked() {
    const player = players.find(player => player.id === marked)
    if (!player || player.id === alias) close()
    else if (phonesOf(player) > 0) asking = player
    else void save({ player: player.id })
  }

  async function save(to: { player: string } | { name: string }) {
    if (await saving.run(() => changeMe(db, to))) close()
  }

  function add(event: SubmitEvent) {
    event.preventDefault()
    void save({ name: name.trim() })
  }
</script>

{#if !picking}
  <div class="settings-row settings-item" role="group" aria-label="Alias">
    <span class="label">Alias</span>
    <span class="name">{aliasName}</span>
    <button type="button" class="settings-icon" aria-label="Change your alias" onclick={open}><Pencil aria-hidden="true" /></button>
  </div>
{:else}
  <h2>Pick your alias</h2>
  {#if players.length === 0}
    <p>Get the group’s data first: local network, or open a file.</p>
    <!-- Only the open group shares (et-28): the reason nothing comes, in view, not only in the "?" (E4-4). -->
    <p>The other phone must have this group open.</p>
  {/if}
  {@render getData(players.length === 0)}
  {#if players.length > 0}
    <p>Tap your own name, then “That’s me”.</p>
    <ul class="names" aria-label="Names">
      {#each players as player (player.id)}
        {@const others = phonesOf(player)}
        <li>
          <button type="button" class="settings-row" aria-pressed={marked === player.id} onclick={() => (marked = player.id)}>
            <span class="label">{player.name}</span>
            {#if player.id === alias}
              <span class="note">your alias</span>
            {:else if others}
              <span class="note">on {others} other {others === 1 ? 'phone' : 'phones'}</span>
            {/if}
            <span class="mark">{#if marked === player.id}<Check aria-hidden="true" />{/if}</span>
          </button>
        </li>
      {/each}
    </ul>
    <div class="settings-actions">
      <button type="button" class="tap-area settings-button" disabled={marked === null} onclick={takeMarked}>That’s me</button>
      {#if alias !== null}
        <button type="button" class="tap-area settings-button" onclick={close}>Cancel</button>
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
        {#if existing}
          <p role="alert" class="settings-problem">Already in the list</p>
          <button type="button" class="tap-area settings-button take" onclick={() => ((marked = existing.id), (adding = false))}>Mark {existing.name}</button>
        {/if}
      </form>
    {:else}
      <!-- Apart from the names, so it doesn't look like one more. -->
      <button type="button" class="new-alias" onclick={() => ((name = ''), (adding = true))}>
        + New alias <small>only for someone not in the list</small>
      </button>
    {/if}
  {/if}
{/if}
<NotSaved {saving} />

{#if asking}
  {@const player = asking}
  {@const others = phonesOf(player)}
  <ConfirmDialog
    title={`Are you ${player.name}?`}
    message={`${player.name} already uses ${others === 1 ? 'another phone' : `${others} other phones`}. Go on only if you are ${player.name}: one person may use several phones.`}
    confirmLabel="Yes, that’s me"
    onCancel={() => (asking = null)}
    onConfirm={() => {
      // Read the id before closing: `player` is `asking`, which is null once the dialog closes.
      const id = player.id
      asking = null
      void save({ player: id })
    }}
  />
{/if}

<style>
  .take {
    margin-top: 0.5rem;
    overflow-wrap: anywhere;
  }

  .name {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .settings-icon {
    margin-right: -12px;
  }

  /* One name per line, as plain rows: the first with a line above it too. */
  .names {
    margin-top: 0.5rem;
    border-top: 1px solid var(--settings-line);
  }

  .names button {
    display: flex;
    width: 100%;
    align-items: center;
    gap: 0.5rem;
    color: white;
    text-align: left;
  }

  .names .label {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .note {
    font-size: 0.875rem;
    color: var(--settings-hint);
  }

  .mark {
    display: grid;
    flex: none;
    place-items: center;
    width: 1.5rem;
    color: var(--color-accent);
  }

  .mark :global(svg) {
    width: 18px;
    height: 18px;
  }

  [aria-pressed='true'] .label {
    color: var(--color-accent);
    font-weight: 600;
  }

  .new-alias {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 0.5rem;
    width: 100%;
    min-height: 3rem;
    margin-top: 1rem;
    padding: 0.75rem;
    border: 1px dashed rgb(255 255 255 / 0.22);
    border-radius: 0.5rem;
    color: white;
    font-size: 0.9375rem;
    text-align: left;
  }

  .new-alias small {
    font-size: 0.8125rem;
    color: var(--settings-hint);
  }

  /* As the other sections' headings (Settings.svelte). */
  h2 {
    margin-top: 2rem;
    font-size: 1.125rem;
    line-height: 1.75rem;
    font-weight: 600;
    color: white;
  }
</style>
