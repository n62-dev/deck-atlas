<script lang="ts">
  import { tick } from 'svelte'
  import { db, live } from '../../db/database'
  import { forgetMe, holdsDecksOrGames, leaveGroup, readGroup } from '../../db/group'
  import ConfirmDialog from '../../ui/ConfirmDialog.svelte'
  import { Attempt } from './attempt.svelte'
  import GroupName from './GroupName.svelte'
  import JoinOrStart from './JoinOrStart.svelte'
  import KeyQrCode from './KeyQrCode.svelte'
  import NotSaved from './NotSaved.svelte'
  import SameWifi, { type Nearby } from './SameWifi.svelte'
  import ShareFile from './ShareFile.svelte'
  import WhoAreYou from './WhoAreYou.svelte'

  /** The group's data and its running game go together, so leaving waits until the game is over. */
  const { nearby, gameRunning, onAddDecks }: { nearby: Nearby; gameRunning: boolean; onAddDecks: () => void } = $props()

  // undefined until it has been read, null without a group.
  const group = live(() => readGroup(db))
  const forgetting = new Attempt()
  const leave = new Attempt()
  /** What the dialog for leaving says; null while it is closed. */
  let leaving = $state<string | null>(null)
  /** The group has just started on this phone: what to do next comes first. */
  let started = $state(false)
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

{#if $group === null}
  <JoinOrStart onStarted={() => (started = true)} />
{:else if $group}
  {@const { own, name, me, players, usingApp } = $group}
  {#if name}
    <GroupName {name} {started} {onAddDecks} onInvite={() => void invite()} />
  {/if}
  {#if own.me}
    <h2>You are {me?.name}</h2>
    <button type="button" class="tap-area settings-button mt-3" onclick={() => forgetting.run(() => forgetMe(db))}>That’s not me</button>
    <NotSaved saving={forgetting} />
  {:else}
    <WhoAreYou {players} {usingApp} />
  {/if}

  <SameWifi {nearby} />
  <ShareFile groupKey={own.key} />

  <h2>Group key</h2>
  <p>Only for your group.</p>
  <details class="mt-2 text-sm text-white/70" bind:open={keyShown} bind:this={keyBox}>
    <summary class="tap-area cursor-pointer py-2 text-accent">Show the key</summary>
    <code class="block py-2 text-base text-white select-text">{own.key}</code>
    <KeyQrCode groupKey={own.key} />
    <p>Scan it with this app on the other phone.</p>
  </details>
  {#if gameRunning}
    <p class="mt-2">Leave after the game.</p>
  {:else}
    <button type="button" class="tap-area settings-button mt-2" onclick={() => void askToLeave()}>Leave the group</button>
  {/if}
  <NotSaved saving={leave} />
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
