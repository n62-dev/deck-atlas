<script lang="ts">
  import { onDestroy, onMount } from 'svelte'
  import { db } from '../../db/database'
  import { listGroups } from '../../db/groups'
  import { joinGroup, newCode, renewKeys, type Code, type Joining } from '../../members-app'
  import type { Intro } from '../../sync/joining-room'
  import { Attempt } from './attempt.svelte'
  import CheckCode from './CheckCode.svelte'
  import NotSaved from './NotSaved.svelte'
  import { startAnew } from './next-start'
  import Pairing from './Pairing.svelte'
  import QrCode from './QrCode.svelte'
  import { inIphoneBrowser, takePairLink } from './pair-link'

  /**
   * Joining a group by the two scans (docs/members-design.md section 4), from Settings' "+": this device shows its code and scans the admin's, or both as text with the check
   * code that the two people read out. This device types nothing about itself: the admin picks its player. Then the group and its admin are shown, and a tap on "Join" lets the
   * admin's device send the group. If the admin had removed this device, the admin's device refuses it and this one says so: it needs new keys, offered only when this is
   * the one group on the phone (the keys are the phone's for every group, as in `RemovedDevice.svelte`). A code opened as a link (the phone's camera) is the admin's code already taken; on an iPhone that is only right in the home-screen app.
   */
  let own = $state<Code>()
  let joining = $state<Joining>()
  let intro = $state<Intro>()
  /** The codes came as text: the check code has to match before it goes on. */
  let byText = $state(false)
  let matched = $state(false)
  let mismatch = $state(false)
  /** The admin's person stopped (the codes differ there). */
  let stopped = $state(false)
  let failed = $state(false)
  let confirming = $state(false)
  /** The admin's device refused this one: it had removed it. */
  let refused = $state(false)
  /** How many groups this phone is in, once known. */
  let others = $state<number>()
  const saving = new Attempt()
  const linked = takePairLink()
  const wrongPlace = linked !== '' && inIphoneBrowser()

  onMount(() => void newCode().then(async code => ((own = code), linked && !wrongPlace && (await connect(linked, false)))))
  onDestroy(() => void joining?.close())

  async function connect(text: string, viaText: boolean): Promise<boolean> {
    const made = own && (await joinGroup(own, text))
    if (!made) return false
    joining = made
    byText = viaText
    matched = false
    void made.intro.then(found => (intro = found))
    void made.stopped.then(() => ((stopped = true), void made.close()))
    void made.refused.then(() => ((refused = true), listGroups(db).then(groups => (others = groups.length), () => {})))
    return true
  }

  async function start() {
    await joining?.close()
    joining = intro = undefined
    byText = mismatch = stopped = failed = refused = false
    others = undefined
  }

  async function newKeys() {
    await joining?.close()
    if (await saving.run(renewKeys)) startAnew({ page: 'join' })
  }

  async function join() {
    confirming = true
    // The admin may have gone (its phone off, the app closed): that is "didn’t work", not a failure to save.
    failed = !(await joining!.confirm().catch(() => false))
    if (!failed) startAnew({ page: 'group', joined: true, groupName: intro?.groupName })
    confirming = false
  }
</script>

{#if wrongPlace}
  <div role="alert" class="settings-result problem">Add the app to the Home Screen first, and scan from there.</div>
{:else if mismatch}
  <div role="alert" class="settings-result problem"><b>The check codes differ.</b> Stop here. Nothing was added and nothing was shared.</div>
  <p>Someone may have swapped a code on the way. Start again, or scan side by side instead.</p>
  <div class="settings-step"><button type="button" class="kit-button primary wide" onclick={() => void start()}>Start again</button></div>
{:else if stopped}
  <div role="alert" class="settings-result problem"><b>The admin stopped.</b> The check codes differ. Nothing was added and nothing was shared.</div>
  <div class="settings-step"><button type="button" class="kit-button primary wide" onclick={() => void start()}>Start again</button></div>
{:else if joining && byText && !matched}
  <CheckCode code={joining.check} onMatch={() => (matched = true)} onMismatch={() => ((mismatch = true), void joining?.stop())} />
{:else if joining && refused}
  <div role="alert" class="settings-result problem"><b>The admin removed this device.</b> It can’t join with its old keys.</div>
  <div class="settings-step">
    {#if others === undefined}
      <!-- Counting the groups on this phone. -->
    {:else if others > 0}
      <p>To join again with new keys, first leave the other groups on this phone.</p>
    {:else}
      <button type="button" class="kit-button primary wide" onclick={() => void newKeys()}>Join again with new keys</button>
    {/if}
    <button type="button" class="kit-button quiet wide" onclick={() => void start()}>Cancel</button>
  </div>
{:else if joining && intro}
  <div class="box">
    <h3>{intro.groupName}</h3>
    <p>The admin is {intro.adminName}.</p>
  </div>
  <div class="settings-step">
    <button type="button" class="kit-button primary wide" disabled={confirming} onclick={() => void join()}>Join {intro.groupName}</button>
    <button type="button" class="kit-button quiet wide" onclick={() => void start()}>Cancel</button>
  </div>
  {#if failed}<div role="alert" class="settings-result problem">That didn’t work. Cancel and start again.</div>{/if}
{:else if joining}
  {#if own && !byText}
    <QrCode text={own.text} label="Your code as a QR code" />
    <p>Let the admin’s device scan this code.</p>
  {/if}
  <div class="box"><p role="status">Waiting for the admin’s device…</p></div>
{:else}
  <Pairing {own} hint="Show this code to the admin of the group. It is of no use to anyone else." scan="Scan the admin’s code" other="The admin’s code" onCode={connect} />
{/if}

<NotSaved {saving} />
