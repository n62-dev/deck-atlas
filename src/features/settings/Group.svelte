<script lang="ts">
  import { Info, Pencil, QrCode } from '@lucide/svelte'
  import { tick } from 'svelte'
  import { db, live } from '../../db/database'
  import { holdsDecksOrGames, readGroup } from '../../db/group'
  import { leaveOpenGroup } from '../../db/groups'
  import ConfirmDialog from '../../ui/ConfirmDialog.svelte'
  import Alias from './Alias.svelte'
  import { Attempt } from './attempt.svelte'
  import ConnectionLog from './ConnectionLog.svelte'
  import GroupName from './GroupName.svelte'
  import Invite from './Invite.svelte'
  import LocalNetwork, { type Nearby } from './LocalNetwork.svelte'
  import { justStarted, startAnew, takeAlready } from './next-start'
  import NotSaved from './NotSaved.svelte'
  import Page from './Page.svelte'
  import ShareFile from './ShareFile.svelte'

  /**
   * The group's page, one tap from Settings' first page: one tight page (Norman's pick G1, et-26). Its name with Rename as an icon after it;
   * your alias, Invite and the key; Share (local network, by file, the connection log); Leave, in red. The group's data and its running game
   * go together, so leaving waits until the game is over. Leaving deletes the group's database and starts the app anew with another group or
   * none (et-28); once the group is gone in another window, `onLeft` goes back to Settings.
   */
  interface Props {
    nearby: Nearby
    gameRunning: boolean
    onAddDecks: () => void
    onBack: () => void
    onLeft: () => void
  }

  const { nearby, gameRunning, onAddDecks, onBack, onLeft }: Props = $props()
  /** The group has just started on this phone: what to do next comes first. */
  const started = justStarted()
  /** Its key was scanned, typed or opened as a link on this phone, which has it already (et-28). */
  const already = takeAlready()

  // undefined until it has been read, null without a group.
  const group = live(() => readGroup(db))
  $effect(() => {
    if ($group === null) onLeft()
  })
  const leave = new Attempt()
  /** What the dialog for leaving says; null while it is closed. */
  let leaving = $state<string | null>(null)
  let renaming = $state(false)
  let keyShown = $state(false)
  let inviteRow = $state<HTMLElement>()

  async function invite() {
    keyShown = true
    await tick()
    inviteRow?.scrollIntoView({ block: 'start' })
  }

  async function askToLeave() {
    leaving = (await holdsDecksOrGames(db))
      ? 'Deletes decks and games from this phone. Those no other phone has are lost: send a file first.'
      : 'No decks or games on this phone.'
  }
</script>

{#if $group}
  {@const { own, name, me, players, otherPhones } = $group}
  <Page title={name ? (started ? `${name} is ready` : name) : 'New group'} below="Settings" {onBack}>
    {#snippet action()}
      {#if name && !renaming}
        <button type="button" class="settings-icon" aria-label="Rename the group" onclick={() => (renaming = true)}><Pencil aria-hidden="true" /></button>
      {/if}
    {/snippet}
    {#if already}
      <div role="status" class="settings-result link"><Info aria-hidden="true" />You’re already in {name ?? 'this group'}.</div>
    {/if}
    {#if name && renaming}
      <GroupName {name} onClose={() => (renaming = false)} />
    {/if}
    {#if started}
      <div class="settings-actions next">
        <button type="button" class="tap-area settings-button" onclick={onAddDecks}>Add your decks</button>
        <button type="button" class="tap-area settings-button" onclick={() => void invite()}>Invite the others</button>
      </div>
    {/if}

    <Alias alias={own.me ? (me?.id ?? own.me) : null} {players} {otherPhones}>
      {#snippet getData(button)}
        <ShareFile groupKey={own.key} groupName={name} openOnly {button} />
      {/snippet}
    </Alias>

    <div class="settings-row settings-item invite" bind:this={inviteRow}>
      <span class="label">Invite</span>
      <button type="button" class="tap-area settings-button" aria-expanded={keyShown} onclick={() => (keyShown = !keyShown)}>
        <QrCode aria-hidden="true" />{keyShown ? 'Hide the key' : 'Show the key'}
      </button>
    </div>
    {#if keyShown}
      <Invite groupKey={own.key} />
    {/if}

    <h2>Share</h2>
    <LocalNetwork {nearby} />
    <ShareFile groupKey={own.key} groupName={name} {gameRunning} />
    <ConnectionLog />

    <!-- Apart from Share, as far as a section. -->
    {#if gameRunning}
      <p class="mt-8!">Leave after the game.</p>
    {:else}
      <button type="button" class="tap-area settings-button danger mt-8!" onclick={() => void askToLeave()}>Leave the group</button>
    {/if}
    <NotSaved saving={leave} />
  </Page>
{/if}

{#if leaving}
  <ConfirmDialog
    title="Leave the group?"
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
  /* At the top, under the title. */
  .settings-result.link {
    margin: 0 0 0.75rem;
  }

  /* What comes next stands apart from the rows under it. */
  .next {
    margin-bottom: 0.75rem;
  }

  /* Apart from the list of names above it; right under the alias's row, as the next row. */
  .invite {
    margin-top: 1rem;
  }

  :global(.settings-row) + .invite {
    margin-top: 0;
  }
</style>
