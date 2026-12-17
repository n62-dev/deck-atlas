<script lang="ts">
  import { tick } from 'svelte'
  import { db, live } from '../../db/database'
  import { holdsDecksOrGames, leaveGroup, readGroup } from '../../db/group'
  import ConfirmDialog from '../../ui/ConfirmDialog.svelte'
  import Alias from './Alias.svelte'
  import { Attempt } from './attempt.svelte'
  import GroupName from './GroupName.svelte'
  import KeyQrCode from './KeyQrCode.svelte'
  import NotSaved from './NotSaved.svelte'
  import SameWifi, { type Nearby } from './SameWifi.svelte'
  import Page from './Page.svelte'
  import ShareFile from './ShareFile.svelte'

  /**
   * The group's page, under Groups: its name and Rename, your alias, Invite, Share, Leave. The group's data and its running game go together,
   * so leaving waits until the game is over. Once the group is gone (left here or in another window), `onLeft` goes back to Groups.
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

  // undefined until it has been read, null without a group.
  const group = live(() => readGroup(db))
  $effect(() => {
    if ($group === null) onLeft()
  })
  const leave = new Attempt()
  /** What the dialog for leaving says; null while it is closed. */
  let leaving = $state<string | null>(null)
  let keyShown = $state(false)
  let keyBox = $state<HTMLElement>()

  async function invite() {
    keyShown = true
    await tick()
    keyBox?.scrollIntoView({ block: 'start' })
  }

  async function askToLeave() {
    leaving = (await holdsDecksOrGames(db))
      ? 'Deletes decks and games from this phone. Those no other phone has are lost: send a file first.'
      : 'No decks or games on this phone.'
  }
</script>

{#if $group}
  {@const { own, name, me, players, usingApp } = $group}
  <Page title={name ? (started ? `${name} is ready` : name) : 'Your group'} below="Groups" {onBack}>
    {#if name}
      <GroupName {name} {started} {onAddDecks} onInvite={() => void invite()} />
    {/if}
    <Alias alias={own.me ? (me?.name ?? '') : null} {players} {usingApp} />

    <h2>Invite</h2>
    <p>Only for your group.</p>
    <details class="mt-2 text-sm text-white/70" bind:open={keyShown} bind:this={keyBox}>
      <summary class="tap-area cursor-pointer py-2 text-accent">Show the key</summary>
      <code class="block py-2 text-base text-white select-text">{own.key}</code>
      <KeyQrCode groupKey={own.key} />
      <p>Scan it with this app on the other phone.</p>
    </details>

    <h2>Share</h2>
    <SameWifi {nearby} />
    <ShareFile groupKey={own.key} />

    {#if gameRunning}
      <p class="mt-7!">Leave after the game.</p>
    {:else}
      <button type="button" class="tap-area settings-button mt-7" onclick={() => void askToLeave()}>Leave the group</button>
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
    onCancel={() => (leaving = null)}
    onConfirm={() => {
      leaving = null
      void leave.run(() => leaveGroup(db))
    }}
  />
{/if}
