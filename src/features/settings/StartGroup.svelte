<script lang="ts">
  import { focusFirst } from '../../ui/focus'
  import Confirm from '../../ui/Confirm.svelte'
  import { readStarting, startNewGroup } from '../../members-app'
  import { keyNameTaken, makeDevicePasskey, makeSecurityKey, MAX_KEY_NAME, MAX_PASSKEYS, type AdminPasskey } from '../../members-passkeys'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'
  import { startAnew } from './next-start'
  import './members.css'

  /**
   * Starting a new group, from Settings' "+": its name, then your own, then how the admin's actions are protected (docs/members-design.md sections 1 and 7).
   * The main button sets up this device's own passkey; "Use security keys instead" adds one or two named keys (and then no device passkey is listed); a small grey link
   * starts without one, after the kit's confirmation. A starting file (made by the moving script) is an option under the name: its records are the group's first, and you
   * say which player in it you are. Then the recovery code, shown once, which has to be pasted or typed back whole. Start acts once: every tap would make a group of its own.
   */

  let groupName = $state('')
  let myName = $state('')
  /** 0 the name, 1 your name and the passkey, 2 the security keys. */
  let step = $state(0)
  let skipping = $state(false)
  let starting = $state(false)
  let code = $state<string | null>(null)
  let typed = $state('')
  let copied = $state(false)
  let picker = $state<HTMLInputElement>()
  let fileProblem = $state(false)
  // Raw: the file goes on to be hashed and signed as plain objects, not through a proxy.
  let starter = $state.raw<ReturnType<typeof readStarting>>(null)
  let me = $state('')
  let keys = $state<AdminPasskey[]>([])
  let keyName = $state('')
  const saving = new Attempt()
  const touching = new Attempt()

  const nameReady = $derived(me !== '' || myName.trim() !== '')
  const taken = $derived(keyNameTaken(keyName, keys.map(({ name }) => name)))
  const digits = (text: string) => text.toLowerCase().replace(/[\s-]/g, '')
  const matches = $derived(code !== null && digits(typed) === digits(code))

  async function pickFile() {
    const text = await picker?.files?.[0]?.text()
    starter = text === undefined ? null : readStarting(text)
    fileProblem = text !== undefined && starter === null
    if (starter?.group && !groupName.trim()) groupName = starter.group
    me = ''
  }

  /** The device's own passkey is made first (the lock asks), then the group starts; `passkeys` made before are security keys. Cancelling the lock starts nothing. */
  async function start(passkeys: AdminPasskey[] | 'device') {
    skipping = false
    if (starting) return
    starting = true
    const done = await saving.run(async () => {
      const made = passkeys === 'device' ? [await makeDevicePasskey(myName.trim() || String(starter?.players.find(({ id }) => id === me)?.name))] : passkeys
      code = await startNewGroup({ groupName: groupName.trim(), myName: myName.trim(), passkeys: made, file: starter?.file, ...(me && { me }) })
    })
    starting = done
  }

  async function addKey() {
    const name = keyName.trim()
    if (await touching.run(async () => (keys = [...keys, await makeSecurityKey(name)]))) keyName = ''
  }

  async function copy() {
    await navigator.clipboard?.writeText(code ?? '').catch(() => {})
    copied = true
  }
</script>

{#if code !== null}
  <div class="steps" aria-hidden="true"><i class="done"></i><i class="done"></i><i class="done"></i></div>
  <h2 class="kit-head">Your recovery code</h2>
  <form class="settings-form settings-step" onsubmit={event => (event.preventDefault(), matches && startAnew({ page: 'group', started: true }))}>
    <p>Keep it in your password manager. It is shown once, and nobody can look it up: with it you take the group back if this device and its passkeys are lost.</p>
    <p role="status" class="code-groups"><strong aria-label="Recovery code">{code}</strong></p>
    <div class="settings-actions"><button type="button" class="kit-button" onclick={() => void copy()}>{copied ? 'Copied' : 'Copy the code'}</button></div>
    <label for="recovery-back">Paste or type the whole code</label>
    <div>
      <input id="recovery-back" class="kit-field" bind:value={typed} autocomplete="off" autocapitalize="off" spellcheck="false" aria-invalid={typed !== '' && !matches && digits(typed).length >= digits(code).length} />
    </div>
    {#if typed !== '' && !matches && digits(typed).length >= digits(code).length}<p role="alert" class="settings-problem">That is not the code.</p>{/if}
    <button class="kit-button primary wide" disabled={!matches}>Continue</button>
  </form>
{:else if step === 2}
  <div class="steps" aria-hidden="true"><i class="done"></i><i class="done"></i><i class="done"></i></div>
  <h2 class="kit-head">Security keys</h2>
  <form class="settings-form settings-step" onsubmit={event => (event.preventDefault(), void addKey())} use:focusFirst>
    <p>Security keys replace this device’s passkey. Add two, and keep one as a spare.</p>
    {#if keys.length > 0}
      <div class="adm-card">
        {#each keys as key (key.key)}<div class="adm-row"><span class="grow"><b>{key.name}</b><small>Added</small></span></div>{/each}
      </div>
    {/if}
    {#if keys.length < MAX_PASSKEYS}
      <label for="key-name">Name</label>
      <div>
        <input id="key-name" class="kit-field" bind:value={keyName} maxlength={MAX_KEY_NAME} autocomplete="off" placeholder="For example YubiKey A" aria-invalid={taken} />
      </div>
      {#if taken}<p role="alert" class="settings-problem">A key with this name is already listed.</p>{/if}
      <button class="kit-button wide" disabled={!keyName.trim() || taken}>Add a security key</button>
    {/if}
    {#if keys.length === 1}<p>With one key only, a lost key leaves just the recovery code.</p>{/if}
    <button type="button" class="kit-button primary wide" disabled={keys.length === 0 || starting} onclick={() => void start(keys)}>Start</button>
    <button type="button" class="kit-button quiet wide" onclick={() => (step = 1)}>Back</button>
    <NotSaved saving={touching} />
  </form>
{:else if step === 1}
  <div class="steps" aria-hidden="true"><i class="done"></i><i class="done"></i><i></i></div>
  <h2 class="kit-head">{groupName.trim()}</h2>
  <form class="settings-form settings-step" onsubmit={event => (event.preventDefault(), void start('device'))} use:focusFirst>
    {#if starter}
      <label for="first-name">Who are you in the file?</label>
      <div>
        <select id="first-name" class="kit-field" bind:value={me}>
          <option value="">A new player</option>
          {#each starter.players as player (player.id)}<option value={player.id}>{player.name}</option>{/each}
        </select>
      </div>
    {/if}
    {#if !starter || me === ''}
      <label for="first-name-new">Your name</label>
      <div>
        <input id="first-name-new" class="kit-field" bind:value={myName} maxlength="40" autocomplete="off" placeholder="Wren" />
      </div>
    {/if}
    <p>You are the group’s admin. Adding and removing devices asks for a passkey: the lock of this device (fingerprint, PIN or a password manager), or security keys.</p>
    <button class="kit-button primary wide" disabled={!nameReady || starting}>Set up a passkey on this device</button>
    <button type="button" class="kit-button quiet wide" disabled={!nameReady || starting} onclick={() => (step = 2)}>Use security keys instead</button>
    <button type="button" class="kit-link skip" disabled={!nameReady || starting} onclick={() => (skipping = true)}>Start without a passkey</button>
    <button type="button" class="kit-button quiet wide" onclick={() => (step = 0)}>Back</button>
  </form>
{:else}
  <div class="steps" aria-hidden="true"><i class="done"></i><i></i><i></i></div>
  <form class="settings-form settings-step" onsubmit={event => (event.preventDefault(), (step = 1))} use:focusFirst>
    <label for="group-name">The group’s name</label>
    <div>
      <input id="group-name" class="kit-field" bind:value={groupName} maxlength="40" autocomplete="off" placeholder="Friday table" />
    </div>
    <p>Everyone in the group sees it. It can be renamed later.</p>
    <button class="kit-button primary wide" disabled={!groupName.trim()}>Next</button>
    <button type="button" class="kit-link skip" onclick={() => picker?.click()}>Start from a file</button>
    <input bind:this={picker} type="file" accept=".json,.txt,application/json,text/plain" hidden aria-label="Starting file" onchange={() => void pickFile()} />
    {#if starter}<p role="status">Starting file: {starter.players.length} players.</p>{/if}
    {#if fileProblem}<p role="alert" class="settings-problem">That isn’t a starting file.</p>{/if}
  </form>
{/if}

{#if skipping}
  <Confirm
    dialog
    title="Start without a passkey"
    lines={['Anyone who has this device unlocked, or harmful software on it, can add or remove devices. Your recovery code can undo that. You can add a passkey later in the admin panel.']}
    keep="Set up a passkey"
    act="Start without one"
    tone="loses"
    onKeep={() => ((skipping = false), void start('device'))}
    onAct={() => void start([])}
  />
{/if}
<NotSaved {saving} />
