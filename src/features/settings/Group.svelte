<script lang="ts">
  import { Pencil } from '@lucide/svelte'
  import { db, live } from '../../db/database'
  import { holdsDecksOrGames, readGroup } from '../../db/group'
  import { leaveOpenGroup } from '../../db/groups'
  import ConfirmDialog from '../../ui/ConfirmDialog.svelte'
  import AddDevice from './AddDevice.svelte'
  import { Attempt } from './attempt.svelte'
  import ConnectionLog from './ConnectionLog.svelte'
  import GroupName from './GroupName.svelte'
  import WiFi, { type Nearby } from './WiFi.svelte'
  import { justStarted, startAnew } from './next-start'
  import NotSaved from './NotSaved.svelte'
  import Page from './Page.svelte'
  import ShareFile from './ShareFile.svelte'

  /**
   * The group's page, one tap from Settings' first page: one tight page (Norman's pick G1, et-26). Its name, with Rename as an icon after it for the admin; who you are;
   * "Add a device" for the admin; Share (Wi-Fi, by file, the connection log); Leave, in red. A phone taken off the list says so and offers Leave. The group's data and
   * its running game go together, so leaving waits until the game is over. Leaving deletes the group's database and starts the app anew with another group or none
   * (et-28); once the group is gone in another window, `onLeft` goes back to Settings. Plain in M6a: the people, the admin panel and the QR codes are M6b.
   */
  interface Props {
    nearby: Nearby
    gameRunning: boolean
    onAddDecks: () => void
    onBack: () => void
    onLeft: () => void
    /** The admin panel, or for a member the way to take over with the recovery code. */
    onAdmin: () => void
  }

  const { nearby, gameRunning, onAddDecks, onBack, onLeft, onAdmin }: Props = $props()
  /** The group has just started on this phone: what to do next comes first. */
  const started = justStarted()

  // undefined until it has been read, null without a group.
  const group = live(() => readGroup(db))
  $effect(() => {
    if ($group === null) onLeft()
  })
  const leave = new Attempt()
  /** What the dialog for leaving says; null while it is closed. */
  let leaving = $state<string | null>(null)
  let renaming = $state(false)
  let adding = $state(false)

  async function askToLeave() {
    leaving = (await holdsDecksOrGames(db))
      ? 'Deletes decks and games from this phone. Those no other phone has are lost: send a file first.'
      : 'No decks or games on this phone.'
  }
</script>

{#if $group}
  {@const { name, me, admin, removed } = $group}
  <Page title={name ? (started ? `${name} is ready` : name) : 'New group'} {onBack}>
    {#snippet action()}
      {#if name && admin && !renaming}
        <button type="button" class="kit-icon" aria-label="Rename the group" onclick={() => (renaming = true)}><Pencil aria-hidden="true" /></button>
      {/if}
    {/snippet}
    {#if name && renaming}
      <GroupName {name} onClose={() => (renaming = false)} />
    {/if}
    {#if removed || nearby.removed}
      <p role="alert" class="settings-problem">This device is not in the group any more. Its data is hidden. Leave the group to start again.</p>
    {/if}
    {#if started}
      <div class="settings-actions next">
        <button type="button" class="kit-button" onclick={onAddDecks}>Add your decks</button>
        <button type="button" class="kit-button" onclick={() => (adding = true)}>Add a device</button>
      </div>
    {/if}

    <div class="settings-row settings-item">
      <span class="label">You are</span>
      <span>{me?.name ?? (removed ? 'not on the list' : '…')}</span>
      {#if !removed}<button type="button" class="kit-button" onclick={onAdmin}>{admin ? 'Admin' : 'Admin recovery'}</button>{/if}
    </div>

    {#if admin && !removed}
      {#if adding}
        <AddDevice group={$group} groupName={name ?? ''} onDone={() => (adding = false)} />
      {:else}
        <div class="settings-row settings-item">
          <span class="label">Devices</span>
          <button type="button" class="kit-button" onclick={() => (adding = true)}>Add a device</button>
        </div>
      {/if}
    {/if}

    <h2 class="kit-head">Share</h2>
    <WiFi {nearby} />
    {#if !removed}<ShareFile groupName={name} />{/if}
    <ConnectionLog />

    <!-- Apart from Share, as far as a section. -->
    {#if gameRunning}
      <p class="leave">Leave after the game.</p>
    {:else}
      <button type="button" class="kit-button red leave" onclick={() => void askToLeave()}>Leave the group</button>
    {/if}
    <NotSaved saving={leave} />
  </Page>
{/if}

{#if leaving}
  <ConfirmDialog
    title="Leave group"
    message={leaving}
    confirmLabel="Leave"
    destructive
    typeToConfirm={$group?.name ?? undefined}
    onCancel={() => (leaving = null)}
    onConfirm={() => {
      leaving = null
      void leave.run(async () => (await leaveOpenGroup(db), startAnew({ page: 'settings' })))
    }}
  />
{/if}

<style>
  /* What comes next stands apart from the rows under it. */
  .next {
    margin-bottom: 0.75rem;
  }
</style>
