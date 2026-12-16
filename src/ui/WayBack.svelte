<script lang="ts">
  import { AREAS, type Area } from './areas'
  import Device from './Device.svelte'

  /**
   * The way back, from mockups/atlas.js: the atlas device waits half visible at the bottom edge. A tap goes home; press and slide opens a fan
   * of the four areas and goes straight to the one the finger points at. Only the direction counts, so the finger needn't land on a small
   * circle. Only the first finger counts; others that touch the screen meanwhile change nothing.
   */
  const { onGo }: { onGo: (area: Area | null) => void } = $props()

  /** Where each area stands in the fan, in degrees from straight up. */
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
    to = Math.hypot(dx, dy) > 74 ? AREAS[Math.min(3, Math.max(0, Math.floor((angle + 88) / 44)))].id : null
    turn = angle
  }

  function up(event: PointerEvent) {
    if (event.pointerId !== press?.id) return
    const [opened, target] = [open, to]
    letGo()
    if (!opened) onGo(null)
    else if (target) onGo(target)
  }

  function letGo() {
    clearTimeout(press?.wait)
    press = null
    open = false
    to = null
    turn = 0
  }

  $effect(() => () => clearTimeout(press?.wait))
</script>

<div class="room">
  <button
    type="button"
    class="way"
    aria-label="Back to the atlas. Press and slide to go straight to another area"
    onpointerdown={down}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={event => event.pointerId === press?.id && letGo()}
    oncontextmenu={event => event.preventDefault()}
    onclick={event => event.detail === 0 && onGo(null)}
  >
    <Device {turn} />
  </button>
</div>

{#if open}
  <div class="fan" aria-hidden="true">
    {#each AREAS as { id, label, Icon }, i (id)}
      <div class:lit={to === id} style:--a="{FAN[i]}deg" style:--i={i}><span><Icon /></span><b>{label}</b></div>
    {/each}
  </div>
{/if}

<style>
  /* Room at the bottom of the screen, so that the device covers nothing. */
  .room {
    flex: none;
    height: 48px;
  }
  .way {
    position: fixed;
    z-index: 60;
    left: 50%;
    bottom: calc(env(safe-area-inset-bottom) * 0.5 - 44px);
    width: 96px;
    height: 96px;
    margin-left: -48px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    touch-action: none;
    -webkit-touch-callout: none;
    animation: peek 0.5s var(--spring);
    transition: translate 0.3s var(--spring);
  }
  .way:active {
    translate: 0 -6px;
  }
  .way::after {
    content: '';
    position: absolute;
    inset: 27%;
    border-radius: 50%;
    background: var(--strong);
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
    animation: fly 0.4s var(--spring) calc(var(--i) * 25ms) backwards;
  }
  .fan span {
    width: 58px;
    height: 58px;
    border-radius: 50%;
    display: grid;
    place-content: center;
    background: var(--raised);
    color: var(--portal);
    transition: scale 0.25s var(--spring);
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
