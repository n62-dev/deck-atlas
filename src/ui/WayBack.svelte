<script lang="ts">
  import { onMount } from 'svelte'
  import { AREAS, type Area } from './areas'
  import { flyIn, land, takeOff } from './flight'
  import Orb from './Orb.svelte'
  import { swallowClick } from './press'

  /**
   * The way back, from mockups/device-family.js: an orb of the atlas device's family waits half visible at the bottom edge, on a clear screen
   * with a soft halo round it, and on an iPhone above the home indicator. It is the orb of the portal that was taken, which flew down from
   * there, with the area's icon in its hub. A tap goes home (or `label` says where); press and slide opens a fan of the four areas and goes
   * straight to the one the finger points at. Only the direction counts, so the finger needn't land on a small circle. Only the first finger
   * counts; others that touch the screen meanwhile change nothing.
   */
  interface Props {
    /** The area it leads back from; its icon is in the hub. None for Battlefield and the window for a new game. */
    area: Area | null
    /** What a tap does, for those who can't see it. */
    label?: string
    /** The soft patch round it, where a list runs under it; not under the window for a new game, which doesn't move. */
    halo?: boolean
    onGo: (area: Area | null) => void
  }

  const { area, label = 'Back to the atlas', halo = true, onGo }: Props = $props()
  const Icon = $derived(area === 'battlefield' ? null : AREAS.find(each => each.id === area)?.Icon)

  /** The fan, from the left, in home's order (L2, et-22): Chronicle left, Settings on top, then Battlefield (home's core), Atlas right. */
  const FANNED = ['chronicle', 'settings', 'battlefield', 'atlas'].map(id => AREAS.find(each => each.id === id)!)
  /** Where each stands, in degrees from straight up. */
  const FAN = [-66, -22, 22, 66]
  /** Holding this long opens the fan without moving. */
  const HOLD = 260

  let press: { id: number; x: number; y: number; middle: { x: number; y: number }; wait: ReturnType<typeof setTimeout> } | null = null
  let open = $state(false)
  let to = $state<Area | null>(null)
  let turn = $state(0)

  function down(event: PointerEvent) {
    if (press) return
    const button = event.currentTarget as HTMLElement
    button.setPointerCapture(event.pointerId)
    const box = button.getBoundingClientRect()
    press = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      middle: { x: box.x + box.width / 2, y: box.y + box.height / 2 },
      wait: setTimeout(() => (open = true), HOLD),
    }
  }

  function move(event: PointerEvent) {
    if (event.pointerId !== press?.id) return
    if (press.y - event.clientY > 14 || Math.abs(press.x - event.clientX) > 20) open = true
    if (!open) return
    const dx = event.clientX - press.middle.x
    const dy = press.middle.y - event.clientY
    const angle = (Math.atan2(dx, dy) * 180) / Math.PI
    to = Math.hypot(dx, dy) > 74 ? FANNED[Math.min(3, Math.max(0, Math.floor((angle + 88) / 44)))].id : null
    turn = angle
  }

  function up(event: PointerEvent) {
    if (event.pointerId !== press?.id) return
    const [opened, target] = [open, to]
    letGo()
    if (!opened) {
      // The browser's click comes after this, and would open what home shows under the finger: the portal's orb, flying back up.
      swallowClick()
      back()
    } else if (target) onGo(target)
  }

  /** Home, with the portal's orb flying back up. */
  function back() {
    if (area !== null && area !== 'battlefield') takeOff('home', area, orb)
    onGo(null)
  }

  // The portal's orb flies in from its place at home; otherwise the way back peeks up from the edge. Its halo shows once it rests.
  let orb: HTMLElement
  let resting = $state(false)
  let peek = $state(false)
  onMount(() => {
    const flight = area === null ? null : land('way-back')
    if (flight?.area === area) void flyIn(orb, flight.from, 30).then(() => (resting = true))
    else {
      peek = true
      resting = true
    }
  })

  // Also when the phone took the finger away without an up or a cancel (an iPhone's own gesture, `lostpointercapture`): else every later
  // press would be ignored (`if (press) return`). After an up there is nothing left to let go.
  function letGo() {
    clearTimeout(press?.wait)
    press = null
    open = false
    to = null
    turn = 0
  }

  $effect(() => () => clearTimeout(press?.wait))
</script>

<button
  type="button"
  class="way"
  class:peek
  class:resting={resting && halo}
  aria-label="{label}. Press and slide to go straight to another area"
  onpointerdown={down}
  onpointermove={move}
  onpointerup={up}
  onpointercancel={event => event.pointerId === press?.id && letGo()}
  onlostpointercapture={event => event.pointerId === press?.id && letGo()}
  oncontextmenu={event => event.preventDefault()}
  onclick={event => event.detail === 0 && back()}
>
  <span class="orb" bind:this={orb} style:--turn="{turn}deg"><Orb>{#if Icon}<Icon />{/if}</Orb></span>
</button>
<i class="socket"></i>
<!-- The iPhone's home indicator strip, as Android's own bar under the page: the orb sits on its line and goes under it, and it takes no presses, so a swipe up there stays the iPhone's "go home". No height elsewhere. -->
<i class="floor"></i>

{#if open}
  <div class="fan" aria-hidden="true">
    {#each FANNED as { id, label, Icon }, i (id)}
      <div class:lit={to === id} style:--a="{FAN[i]}deg" style:--i={i}><span><Icon /></span><b>{label}</b></div>
    {/each}
  </div>
{/if}

<style>
  /* Over the area, which runs to the bottom and keeps room at its end (--way-room in app.css). On an iPhone it stands on the home
     indicator's strip (.floor), as on Android on the system's bar: a little more than half of it shows, the rest goes under the strip. */
  .way {
    position: fixed;
    z-index: 60;
    left: 50%;
    bottom: calc(env(safe-area-inset-bottom) - 44px);
    width: 96px;
    height: 96px;
    margin-left: -48px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    touch-action: none;
    -webkit-touch-callout: none;
    --icon: 22px;
    transition: translate 0.3s var(--settle-4);
  }
  .way.peek {
    animation: peek 0.5s var(--settle-4);
  }
  .way:active {
    translate: 0 -6px;
  }
  /* Only the round button takes taps: the rings' square box would reach past the disc at its corners. */
  .orb {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  /* While the fan is open the rings follow the finger. */
  .orb :global(.gear) {
    transform: rotate(var(--turn));
  }
  /* A soft patch of the background round the orb keeps letters from crossing it. It belongs to the orb at rest: not while it flies in. */
  .way::before {
    content: '';
    position: absolute;
    inset: -16px;
    border-radius: 50%;
    pointer-events: none;
    background: radial-gradient(closest-side, var(--color-bg) 66%, transparent);
    opacity: 0;
    transition: opacity 0.25s;
  }
  .way.resting::before {
    opacity: 1;
  }
  /* Its place (et-22, as the sockets round the device on home): under the orb, showing while it flies in or peeks up. */
  .socket {
    position: fixed;
    z-index: 59;
    left: 50%;
    bottom: calc(env(safe-area-inset-bottom) + 4px);
    width: 20px;
    height: 20px;
    translate: -50% 50%;
    border-radius: 50%;
    background: #5b6069;
    pointer-events: none;
  }
  /* The strip under the area on an iPhone (App.svelte pads <main> by it): drawn over the orb's lower part and catching presses there, so
     the orb ends at the strip's line as at the screen's edge on Android, and a swipe up from the very bottom is only the iPhone's. Norman,
     2026-12-21: the orb drawn over the strip looked like a black panel with the orb higher up than on Android. */
  .floor {
    position: fixed;
    z-index: 61;
    inset: auto 0 0;
    height: env(safe-area-inset-bottom);
    background: var(--color-bg);
  }
  .way:focus-visible {
    outline: 2px solid var(--portal);
    outline-offset: 3px;
  }
  @keyframes peek {
    from {
      translate: 0 60px;
    }
  }

  .fan {
    position: fixed;
    z-index: 59;
    inset: 0;
    background: color-mix(in srgb, var(--color-bg) 95%, transparent);
    color: var(--text);
    pointer-events: none;
    animation: show 0.15s;
  }
  .fan div {
    --r: min(39vw, 168px);
    position: absolute;
    left: 50%;
    bottom: 0;
    width: 84px;
    margin-left: -42px;
    translate: calc(var(--r) * sin(var(--a))) calc(var(--r) * -1 * cos(var(--a)) + 14px);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    font-size: 13px;
    animation: fly 0.4s var(--settle-6) calc(var(--i) * 25ms) backwards;
  }
  /* Every other one settles a step less, so they don't move as one block. */
  .fan div:nth-child(even) {
    animation-timing-function: var(--settle-4);
  }
  .fan span {
    width: 58px;
    height: 58px;
    border-radius: 50%;
    display: grid;
    place-content: center;
    background: var(--raised);
    color: var(--portal);
    transition: scale 0.25s var(--settle-4);
  }
  .fan .lit span {
    background: var(--strong);
    color: var(--on-strong);
    scale: 1.2;
  }
  .fan .lit b {
    color: var(--portal);
  }
  @keyframes show {
    from {
      opacity: 0;
    }
  }
  @keyframes fly {
    from {
      translate: 0 0;
      scale: 0.3;
      opacity: 0;
    }
  }
</style>
