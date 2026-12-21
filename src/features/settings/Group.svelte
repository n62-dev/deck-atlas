<script lang="ts">
  import { Pencil, ShieldCheck } from '@lucide/svelte'
  import { db, live } from '../../db/database'
  import { adminWelcomed, markAdminWelcomed } from '../../db/admin-welcome'
  import { holdsDecksOrGames, readGroup } from '../../db/group'
  import { leaveOpenGroup } from '../../db/groups'
  import { readPeople } from '../../db/people'
  import ConfirmDialog from '../../ui/ConfirmDialog.svelte'
  import AddDevice from './AddDevice.svelte'
  import AdminWelcome from './AdminWelcome.svelte'
  import { Attempt } from './attempt.svelte'
  import ConnectionLog from './ConnectionLog.svelte'
  import GroupName from './GroupName.svelte'
  import type { Nearby } from './nearby'
  import { forgetJoined, joinedGroupName, justJoined, justStarted, startAnew } from './next-start'
  import NotSaved from './NotSaved.svelte'
  import Page from './Page.svelte'
  import People from './People.svelte'
  import RemovedDevice from './RemovedDevice.svelte'
  import ShareFile from './ShareFile.svelte'

  /**
   * The group's page, one tap from Settings' first page (docs/members-design.md section 8). Its name, with Rename as an icon after it for the admin, and the Admin icon beside it; who is the admin; the people by name with the servers and the Removed fold (`People.svelte`); an icon for the admin panel (for a member the way to the recovery code); for a new admin a window once (`AdminWelcome.svelte`) says the shield is where it is; "Send or open a file"; a quiet "Scan in with the admin" for a member; Leave, in red; the connection log, a little apart below it (only for debugging, it goes later).
   * A device taken off the list sees only that, with Join again and Leave (`RemovedDevice.svelte`). The group's data and its running game go together, so leaving waits until the game
   * is over. Leaving deletes the group's database and starts the app anew with another group or none (et-28); once the group is gone in another window, `onLeft` goes back to Settings.
   */
  interface Props {
    nearby: Nearby
    gameRunning: boolean
    onAddDecks: () => void
    /** Says something for a moment, as a toast ('Wren was added'). */
    onToast: (text: string) => void
    onBack: () => void
    onLeft: () => void
    /** The admin panel, or for a member the way to take over with the recovery code. */
    onAdmin: () => void
    /** "Scan in with the admin": this device, listed already, catches up with the admin's device (`JoinGroup` in group mode). */
    onScanIn: (group: string) => void
  }

  const { nearby, gameRunning, onAddDecks, onToast, onBack, onLeft, onAdmin, onScanIn }: Props = $props()
  /** The group has just started, or this phone has just joined it: what to do next, or the box that says so, comes first. */
  const started = justStarted()
  const joined = justJoined()
  const joinedName = joinedGroupName()
  // This phone has just joined: "Wren was added", once, as soon as the group says who this phone is.
  $effect(() => {
    const me = $group?.me
    if (!joined || !me || !justJoined()) return
    forgetJoined()
    onToast(`${me.name} was added`)
  })

  // undefined until it has been read, null without a group.
  const group = live(() => readGroup(db))
  const people = live(() => readPeople(db))
  $effect(() => {
    if ($group === null) onLeft()
  })
  // The first time this phone, as the group's admin, opens the group's page: where the admin panel is, once.
  let welcoming = $state(false)
  $effect(() => {
    const open = $group
    if (open?.admin && !open.removed && !adminWelcomed(open.id)) welcoming = true
  })
  const welcomed = () => {
    if ($group) markAdminWelcomed($group.id)
    welcoming = false
  }
  const leave = new Attempt()
  /** What the dialog for leaving says; null while it is closed. */
  let leaving = $state<string | null>(null)
  let renaming = $state(false)
  /** The page of "Add a device" (the box after starting, and the "+" by People), over this one; its OK and Back come back here. The admin panel has it too, and "Add a server". */
  let adding = $state(false)

  async function askToLeave() {
    leaving = (await holdsDecksOrGames(db))
      ? 'Deletes decks and games from this phone. Those no other phone has are lost: send a file first.'
      : 'No decks or games on this phone.'
  }
</script>

{#if $group && adding}
  <AddDevice group={$group} groupName={$group.name ?? ''} kind="device" onDone={text => ((adding = false), text && onToast(text))} />
{:else if $group}
  {@const { name, admin, removed, outOfStep, lostKeys } = $group}
  {@const gone = removed || nearby.removed}
  <Page title={name ? (started ? `${name} is ready` : name) : (joinedName ?? 'New group')} {onBack}>
    {#snippet action()}
      {#if name && admin && !renaming && !gone}
        <button type="button" class="kit-icon" aria-label="Rename the group" onclick={() => (renaming = true)}><Pencil aria-hidden="true" /></button>
      {/if}
      {#if name && !gone}
        <button type="button" class="kit-icon" aria-label={admin ? 'Admin' : 'Admin recovery'} onclick={onAdmin}><ShieldCheck aria-hidden="true" /></button>
      {/if}
    {/snippet}
    {#if name && renaming}
      <GroupName {name} onClose={() => (renaming = false)} />
    {/if}
    {#if gone}
      <RemovedDevice adminName={$people?.adminName ?? ''} {gameRunning} {lostKeys} onLeave={() => void askToLeave()} />
    {:else}
      {#if outOfStep}<RemovedDevice adminName={$people?.adminName ?? ''} {gameRunning} outOfStep />{/if}
      {#if started}
        <div class="settings-actions next">
          <button type="button" class="kit-button primary" onclick={onAddDecks}>Add your decks</button>
          <button type="button" class="kit-button" onclick={() => (adding = true)}>Add a device</button>
        </div>
      {/if}
      {#if !admin && $people?.adminName}
        <p><b>{$people.adminName}</b> is the admin. Tell {$people.adminName} when something looks wrong.</p>
      {/if}

      {#if $people}<People view={$people} {nearby} {admin} onAdd={admin ? () => (adding = true) : undefined} />{/if}

      <ShareFile groupName={name} />
      <!-- For a device that was away past the door to the old room: it catches up with the admin's device (the admin's own has nobody to scan in with). -->
      {#if !admin}
        <button type="button" class="kit-button quiet wide scan-in" onclick={() => onScanIn($group.id)}>Scan in with the admin</button>
      {/if}

      <!-- Apart from the sections above, as far as a section. -->
      {#if gameRunning}
        <p class="leave">Leave after the game.</p>
      {:else}
        <button type="button" class="kit-button red leave" onclick={() => void askToLeave()}>Leave the group</button>
      {/if}
      <!-- Only for testing the connection, and it goes later: below Leave, a little apart. -->
      <div class="log"><ConnectionLog /></div>
    {/if}
    <NotSaved saving={leave} />
  </Page>
{/if}

{#if welcoming}<AdminWelcome onOk={welcomed} />{/if}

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

  .scan-in {
    margin-top: 0.75rem;
  }

  .log {
    margin-top: 2rem;
  }
</style>
