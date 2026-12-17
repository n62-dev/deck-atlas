<script lang="ts">
  import { Info, Pencil, QrCode } from '@lucide/svelte'
  import { tick } from 'svelte'
  import { db, live } from '../../db/database'
  import { holdsDecksOrGames, leaveGroup, readGroup } from '../../db/group'
  import ConfirmDialog from '../../ui/ConfirmDialog.svelte'
  import Alias from './Alias.svelte'
  import { Attempt } from './attempt.svelte'
  import ConnectionLog from './ConnectionLog.svelte'
  import GroupName from './GroupName.svelte'
  import Invite from './Invite.svelte'
  import { takeIgnoredLink } from './join-link'
  import LocalNetwork, { type Nearby } from './LocalNetwork.svelte'
  import NotSaved from './NotSaved.svelte'
  import Page from './Page.svelte'
  import ShareFile from './ShareFile.svelte'

  /**
   * The group's page, one tap from Settings' first page: one tight page (Norman's pick G1, et-26). Its name with Rename as an icon after it;
   * your alias, Invite and the key; Share (local network, by file, the connection log); Leave, in red. The group's data and its running game
   * go together, so leaving waits until the game is over. Once the group is gone (left here or in another window), `onLeft` goes to joining.
   */
  interface Props {
    nearby: Nearby
    gameRunning: boolean
    /** The group has just started on this phone: what to do next comes first. */
    started: boolean
    onAddDecks: () => void
    onBack: () => void
    onLeft: () => void
  }

  const { nearby, gameRunning, started, onAddDecks, onBack, onLeft }: Props = $props()
  /** A group's link was opened on this phone: say why nothing was joined. */
  const linkIgnored = takeIgnoredLink()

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
  <Page title={name ? (started ? `${name} is ready` : name) : 'Your group'} below="Settings" {onBack}>
    {#snippet action()}
      {#if name && !renaming}
        <button type="button" class="settings-icon" aria-label="Rename the group" onclick={() => (renaming = true)}><Pencil aria-hidden="true" /></button>
      {/if}
    {/snippet}
    {#if linkIgnored}
      <div role="status" class="settings-result problem link">
        <Info aria-hidden="true" />This phone is already in {name ?? 'a group'}. To join another group, leave this one first.
      </div>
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
    <ShareFile groupKey={own.key} groupName={name} />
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
      void leave.run(() => leaveGroup(db))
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
