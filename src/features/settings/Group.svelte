<script lang="ts">
  import { mergeFinder } from '../../core/merged-into'
  import { db, live } from '../../db/database'
  import { forgetMe, leaveGroup } from '../../db/group'
  import ConfirmDialog from '../../ui/ConfirmDialog.svelte'
  import JoinOrStart from './JoinOrStart.svelte'
  import SameWifi, { type Nearby } from './SameWifi.svelte'
  import ShareFile from './ShareFile.svelte'
  import WhoAreYou from './WhoAreYou.svelte'

  const { nearby }: { nearby: Nearby } = $props()

  const stored = live(async () => ({ own: await db.own.get('own'), players: await db.players.toArray() }))

  const own = $derived($stored?.own)
  const players = $derived($stored?.players ?? [])
  const listed = $derived(
    players.filter(player => player.deletedAt === null && player.mergedInto === null).sort((a, b) => a.name.localeCompare(b.name))
  )
  const me = $derived(own?.me ? players.find(player => player.id === mergeFinder(players)(own.me!)) : null)
  let leaving = $state(false)
</script>

{#if $stored && !own}
  <h2>Your group</h2>
  <p>Everyone in a group has the same decks and games on their phone.</p>
  <JoinOrStart />
{:else if own}
  {#if own.me}
    <h2>You are {me?.name}</h2>
    <p>Only you can change your decks.</p>
    <button type="button" class="settings-button mt-3" onclick={() => forgetMe(db)}>That’s not me</button>
  {:else}
    <WhoAreYou players={listed} />
  {/if}

  <SameWifi {nearby} />
  <ShareFile groupKey={own.key} />

  <h2>Group key</h2>
  <p>Whoever has it can join, so only give it to your group.</p>
  <details class="mt-2 text-sm text-white/70">
    <summary class="cursor-pointer py-2 text-accent">Show the key</summary>
    <code class="block py-2 text-base text-white select-text">{own.key}</code>
  </details>
  <button type="button" class="settings-button mt-2" onclick={() => (leaving = true)}>Leave the group</button>
{/if}

{#if leaving}
  <ConfirmDialog
    title="Leave the group?"
    message="All decks and games are deleted from this phone. The others keep theirs. Send a file first if nobody else has your newest changes."
    confirmLabel="Leave"
    destructive
    onCancel={() => (leaving = false)}
    onConfirm={() => {
      leaving = false
      void leaveGroup(db)
    }}
  />
{/if}
