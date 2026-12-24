<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte'
  import { joinGroup, newJoinCode, type Code, type Joining } from '../../members-app'
  import type { Intro } from '../../sync/joining-room'
  import CheckCode from './CheckCode.svelte'
  import ConnectionLog from './ConnectionLog.svelte'
  import JoinAgain from './JoinAgain.svelte'
  import LostAdmin from './LostAdmin.svelte'
  import { startAnew } from './next-start'
  import OtherVersion from './OtherVersion.svelte'
  import Pairing from './Pairing.svelte'
  import QrCode from './QrCode.svelte'
  import { inIphoneBrowser, takePairLink } from './pair-link'
  import { holdUpdates } from '../../ui/hold-updates'
  import { keepScreenOn } from '../../ui/wake-lock'

  /**
   * Joining a group by the two scans (docs/members-design.md section 4), from Settings' "+": this device shows its code and scans the admin's, or both as text with the check
   * code that the two people read out. This device types nothing about itself: the admin picks its player. Then the group and its admin are shown and the device goes on by itself (no button):
   * "<admin> is adding this device…", with a Cancel, until the admin's device has sent the group. From "+" the device makes new keys for the group the admin names (a group already on this phone is said so, and the joining stops).
   * With `group` ("Scan in with the admin" on that group's page) it uses that group's keys, to catch up there; an admin of another group stops it. If the admin had removed
   * this device, the admin's device refuses it and this one says so: it needs new keys, which means leaving the group (`JoinAgain.svelte`). A code opened as a link (the phone's camera)
   * is the admin's code already taken; on an iPhone that is only right in the home-screen app.
   */
  const { group, gameRunning = false }: { group?: string; gameRunning?: boolean } = $props()

  // Raw, not a proxy: the code holds this device's keys, which can't be cloned through one.
  let own = $state.raw<Code>()
  let joining = $state.raw<Joining>()
  let intro = $state<Intro>()
  /** The codes were typed or pasted, not scanned. */
  let byText = $state(false)
  /** Either side got the other's code as text, and the check code, once the admin's device answered. */
  let compare = $state(false)
  let check = $state<string>()
  let matched = $state(false)
  let mismatch = $state(false)
  /** The admin's person stopped (the codes differ there). */
  let stopped = $state(false)
  let failed = $state(false)
  let confirming = $state(false)
  /** The admin's device dropped out of the room, or this one did. */
  let missing = $state(false)
  /** The joining's time is up before the group came (`Joining.expired`). */
  let expired = $state(false)
  /** The admin's device runs another protocol version: which of the two is the older one. */
  let outdated = $state<'this' | 'other'>()
  /** A joining is being made (the room is opened): a second tap, or the scanner seeing the code again, starts nothing. */
  let connecting = false
  /** The admin's device refused this one: it had removed it. */
  let refused = $state(false)
  /** Why this device can't go on with the group it was shown (`Joining.problem`). */
  let problem = $state<'already-here' | 'other-group'>()
  const linked = takePairLink()
  const wrongPlace = linked !== '' && inIphoneBrowser()

  onMount(() => void newJoinCode(group).then(async code => ((own = code), linked && !wrongPlace && (await connect(linked, false, true)))))
  onDestroy(() => void joining?.close())
  // The screen stays on while the two devices find each other: a phone that locks drops out of the room.
  onMount(() => keepScreenOn())
  // A new version of the app waits until the joining is over (a reload would end it).
  onMount(() => holdUpdates())

  /** `viaText`: typed or pasted, so no QR code is shown. `asText`: the check code is compared; also for a link from the phone's camera (review F9), which still shows its QR code for the admin to scan. */
  async function connect(text: string, viaText: boolean, asText = viaText): Promise<boolean> {
    if (connecting || joining) return true
    connecting = true
    const made = await (own ? joinGroup(own, text, asText, { onMissing: now => (missing = now) }) : Promise.resolve(null)).finally(() => (connecting = false))
    if (!made) return false
    joining = made
    byText = viaText
    matched = false
    void Promise.all([made.check, made.compare]).then(([code, comparing]) => joining === made && ((check = code), (compare = comparing)))
    void made.intro.then(async found => {
      // Set together, so that the group is never shown as something to join before the problem is known.
      const why = await made.problem
      // A joining that was cancelled meanwhile is not shown (bug hunt J8: this device goes on by itself once the group is known).
      if (joining !== made) return
      ;[intro, problem] = [found, why ?? undefined]
      if (why) void made.stop()
    })
    void made.stopped.then(() => joining === made && ((stopped = true), void made.close()))
    void made.refused.then(() => joining === made && (refused = true))
    void made.expired.then(() => joining === made && (expired = true))
    void made.outdated.then(older => joining === made && (outdated = older))
    return true
  }

  /** Back to the start. While it waits for the group (`confirming`) the wait ends at once and the room is left in the background: Cancel never waits for the room. */
  function start() {
    void joining?.close().catch(() => {})
    joining = intro = undefined
    byText = compare = mismatch = stopped = failed = refused = confirming = expired = missing = false
    check = problem = outdated = undefined
  }

  // Once the group is known and nothing stands in the way (no problem, and the check code, if there is one, matched), this device goes on by itself.
  $effect(() => {
    if (joining && intro && !problem && !refused && !failed && !confirming && ((!byText && !compare) || matched)) untrack(() => void join())
  })

  async function join() {
    const mine = joining!
    confirming = true
    // The admin may have gone (its phone off, the app closed): that is "didn’t work", not a failure to save.
    const joined = await mine.confirm().catch(() => false)
    // Cancelled meanwhile: the screen has been reset, and it is not this joining's any more.
    if (joining !== mine) return
    failed = !joined
    if (joined) startAnew({ page: 'group', joined: true, groupName: intro?.groupName })
    confirming = false
  }
</script>

{#if wrongPlace}
  <div role="alert" class="settings-result problem">Add the app to the Home Screen first, and scan from there.</div>
{:else if expired}
  <div role="alert" class="settings-result problem"><b>That didn’t work.</b> Start again.</div>
  <div class="settings-step"><button type="button" class="kit-button primary wide" onclick={() => start()}>Start again</button></div>
{:else if outdated}
  <OtherVersion older={outdated} />
  <div class="settings-step"><button type="button" class="kit-button primary wide" onclick={() => start()}>Start again</button></div>
{:else if mismatch}
  <div role="alert" class="settings-result problem"><b>The check codes differ.</b> Stop here. Nothing was added and nothing was shared.</div>
  <p>Someone may have swapped a code on the way. Start again, or scan side by side instead.</p>
  <div class="settings-step"><button type="button" class="kit-button primary wide" onclick={() => start()}>Start again</button></div>
{:else if stopped}
  <div role="alert" class="settings-result problem"><b>The admin stopped.</b> Nothing was added and nothing was shared.</div>
  <div class="settings-step"><button type="button" class="kit-button primary wide" onclick={() => start()}>Start again</button></div>
{:else if problem}
  <div role="alert" class="settings-result problem">
    {#if problem === 'already-here'}
      <b>{intro?.groupName} is already on this device.</b> Open it there.
    {:else}
      <b>That admin is in {intro?.groupName}, not in this group.</b> Nothing was added and nothing was shared.
    {/if}
  </div>
  <div class="settings-step"><button type="button" class="kit-button primary wide" onclick={() => start()}>Start again</button></div>
{:else if joining && (byText || compare) && !matched}
  <CheckCode code={check} onMatch={() => (matched = true)} onMismatch={() => ((mismatch = true), void joining?.stop())} waiting="Waiting for the admin’s device…" onCancel={() => start()} />
{:else if joining && refused}
  <div role="alert" class="settings-result problem"><b>The admin removed this device.</b> It can’t join with its old keys.</div>
  {#if group}
    <JoinAgain {gameRunning}>
      <button type="button" class="kit-button quiet wide" onclick={() => start()}>Cancel</button>
    </JoinAgain>
  {:else}
    <div class="settings-step"><button type="button" class="kit-button quiet wide" onclick={() => start()}>Start again</button></div>
  {/if}
{:else if joining && intro}
  <div class="box">
    <h3>{intro.groupName}</h3>
    <p>The admin is {intro.adminName}.</p>
  </div>
  {#if failed}
    <div role="alert" class="settings-result problem">That didn’t work. Cancel and start again.</div>
  {:else if missing}
    <LostAdmin name={intro.adminName} />
  {:else}
    <div class="box"><p role="status">{intro.adminName} is adding this device…</p></div>
  {/if}
  <div class="settings-step"><button type="button" class="kit-button quiet wide" onclick={() => start()}>Cancel</button></div>
{:else if joining}
  {#if own && !byText}
    <QrCode text={own.text} label="Your code as a QR code" />
  {/if}
  <div class="box"><p role="status">Waiting for the admin’s device…</p></div>
  <div class="settings-step"><button type="button" class="kit-button quiet wide" onclick={() => start()}>Cancel</button></div>
{:else}
  <Pairing {own} scan="Scan the admin’s code" other="The admin’s code" onCode={connect} />
{/if}
<!-- A phone with no group yet has no other page to send its log from, and the joining is what is looked into. -->
<ConnectionLog />

