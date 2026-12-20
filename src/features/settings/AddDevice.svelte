<script lang="ts">
  import { onDestroy, onMount } from 'svelte'
  import type { Group } from '../../db/group'
  import { focusFirst } from '../../ui/focus'
  import { addDevice, newCode, type Adding, type Code } from '../../members-app'
  import type { Status } from '../../members-admin'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'

  /**
   * "Add a device", on the admin's device (docs/members-design.md section 4; M6a: text codes, M6b adds the QR codes and the admin panel). It shows its own code and takes the
   * new device's; the check code that both show has to match when read out. Then the admin says whose device it is (a player, or a new one), a name for it, and adds it:
   * the list is signed (with the passkey, if the group has one) and the device is sent the group. A device that was on the list and was away is only caught up.
   */
  const { group, groupName, onDone }: { group: Group; groupName: string; onDone: () => void } = $props()

  let own = $state<Code>()
  let typed = $state('')
  let wrong = $state(false)
  let adding = $state<Adding>()
  let status = $state<Status>()
  let confirmed = $state(false)
  let player = $state('')
  let newPlayer = $state('')
  let deviceName = $state('')
  let done = $state(false)
  const saving = new Attempt()

  onMount(() => void newCode().then(code => (own = code)))
  onDestroy(() => void adding?.close())

  async function next(event: SubmitEvent) {
    event.preventDefault()
    wrong = false
    const made = own && (await addDevice(own, typed, groupName, group.me?.name ?? 'The admin'))
    if (!made) return void (wrong = true)
    adding = made
    void made.status.then(found => (status = found))
    void made.confirmed.then(() => (confirmed = true))
  }

  const ready = $derived(status === 'new' && (player !== '' || newPlayer.trim() !== '') && deviceName.trim() !== '')

  async function add() {
    if (await saving.run(async () => {
      if (status === 'listed') await adding!.catchUp()
      else await adding!.add({ player, newPlayer: newPlayer.trim(), name: deviceName.trim() })
    })) done = true
  }
</script>

{#if done}
  <div class="settings-form settings-step">
    <h2 class="kit-head">Done</h2>
    <p role="status">The device is in the group.</p>
    <button class="kit-button primary wide" onclick={onDone}>OK</button>
  </div>
{:else if adding}
  <div class="settings-form settings-step">
    <p>Check code</p>
    <p role="status" class="code"><strong>{adding.check}</strong></p>
    <p>It has to be the same on the new device. If it isn’t, stop.</p>
    {#if !status}
      <p role="status">Waiting for the new device…</p>
    {:else if status === 'removed'}
      <p role="alert" class="settings-problem">This device was taken off the list. It has to join again with new keys.</p>
    {:else if !confirmed}
      <p role="status">Waiting for the new device’s person to confirm…</p>
    {:else if status === 'listed'}
      <p>This device is in the group already and was away. It only needs to catch up.</p>
      <button class="kit-button primary wide" onclick={() => void add()}>Catch it up</button>
    {:else}
      <label for="device-player">Whose device is it?</label>
      <div>
        <select id="device-player" class="kit-field" bind:value={player} disabled={newPlayer.trim() !== ''}>
          <option value="">Choose a player</option>
          {#each group.players as one (one.id)}<option value={one.id}>{one.name}</option>{/each}
        </select>
      </div>
      <label for="device-new-player">Or a new player</label>
      <div>
        <input id="device-new-player" class="kit-field" bind:value={newPlayer} maxlength="40" autocomplete="off" disabled={player !== ''} placeholder="Name" />
      </div>
      <label for="device-name">A name for the device</label>
      <div>
        <input id="device-name" class="kit-field" bind:value={deviceName} maxlength="20" autocomplete="off" placeholder="Anna’s phone" />
      </div>
      <button class="kit-button primary wide" disabled={!ready} onclick={() => void add()}>Add the device</button>
    {/if}
  </div>
{:else}
  <form class="settings-form settings-step" onsubmit={next} use:focusFirst>
    <label for="admin-own-code">Your code</label>
    <div>
      <input id="admin-own-code" class="kit-field" readonly value={own?.text ?? ''} aria-label="Your code" />
    </div>
    <p>Send it to the new device, which types it under “Join a group”.</p>
    <label for="device-code">The new device’s code</label>
    <div>
      <input id="device-code" class="kit-field" bind:value={typed} autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste the new device’s code" />
    </div>
    {#if wrong}<p role="alert" class="settings-problem">That isn’t a code.</p>{/if}
    <button class="kit-button primary wide" disabled={!typed.trim() || !own}>Continue</button>
  </form>
{/if}

<NotSaved {saving} />

<style>
  .code {
    font-size: 1.25rem;
    letter-spacing: 0.04em;
  }
</style>
