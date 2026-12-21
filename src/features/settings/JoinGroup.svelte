<script lang="ts">
  import { onDestroy, onMount } from 'svelte'
  import { joinGroup, newCode, type Code, type Joining } from '../../members-app'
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
   * admin's device send the group. A code opened as a link (the phone's camera) is the admin's code already taken; on an iPhone that is only right in the home-screen app.
   */
  let own = $state<Code>()
  let joining = $state<Joining>()
  let intro = $state<Intro>()
  /** The codes came as text: the check code has to match before it goes on. */
  let byText = $state(false)
  let matched = $state(false)
  let mismatch = $state(false)
  let failed = $state(false)
  let confirming = $state(false)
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
    return true
  }

  async function start() {
    await joining?.close()
    joining = intro = undefined
    byText = mismatch = failed = false
  }

  async function join() {
    confirming = true
    if (await saving.run(async () => void (failed = !(await joining!.confirm())))) {
      if (!failed) startAnew({ page: 'group', joined: true })
    }
    confirming = false
  }
</script>

{#if wrongPlace}
  <div role="alert" class="settings-result problem">Add the app to the Home Screen first, and scan from there.</div>
{:else if mismatch}
  <div role="alert" class="settings-result problem"><b>The check codes differ.</b> Stop here. Nothing was added and nothing was shared.</div>
  <p>Someone may have swapped a code on the way. Start again, or scan side by side instead.</p>
  <div class="settings-step"><button type="button" class="kit-button primary wide" onclick={() => void start()}>Start again</button></div>
{:else if joining && byText && !matched}
  <CheckCode code={joining.check} onMatch={() => (matched = true)} onMismatch={() => ((mismatch = true), void joining?.close())} />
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
