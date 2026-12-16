<script module lang="ts">
  /** A seat of the new game, as a light round the device: where it is at the table, and whether it is the second team. */
  export interface Light {
    angle: number
    other: boolean
  }
</script>

<script lang="ts">
  import { onMount, tick } from 'svelte'
  import { AREAS, type Area } from './areas'
  import Device from './Device.svelte'
  import { flyIn, land, takeOff } from './flight'
  import Orb from './Orb.svelte'
  import { anticlockwiseRound, LOWEST } from './orbs'
  import './ring-orb.css'
  import TypeOrbs, { type TypeOrb } from './TypeOrbs.svelte'

  /**
   * The home screen, from mockups/device-family.html: the atlas device with Battlefield at its core and the other areas as portals around
   * it, small orbs 22 px clear of it. While a new game is chosen the portals draw back into the device and the types of game come out where
   * they were; the device moves up and shrinks as far as needed to stay clear of the window below, and shows a light for every seat.
   */
  interface Props {
    choosing: boolean
    /** One per seat of the new game, while choosing. */
    lights: Light[]
    /** The line about the latest game, which opens Chronicle; null without one. */
    lastGame: { when: string; text: string } | null
    onGo: (area: Area) => void
    /** Battlefield, the core. */
    onCore: () => void
    /** The types of game, in their order round the device. */
    types: TypeOrb[]
    chosen: string | null
    onType: (id: string) => void
    /** To the table: the chosen orb tapped again. */
    onCommit: () => void
    /** How much of the bottom the window for a new game takes, in px from the bottom of home. */
    windowRoom: number
  }

  const { choosing, lights, lastGame, onGo, onCore, types, chosen, onType, onCommit, windowRoom }: Props = $props()

  const [atlas, battlefield, chronicle, settings] = AREAS
  /** Degrees, clockwise from the top; Settings and Chronicle down at the lowest places, so they fit beside the device. */
  const PORTALS = [
    { area: atlas, angle: 0 },
    { area: settings, angle: LOWEST },
    { area: chronicle, angle: 360 - LOWEST },
  ]
  const portalTurns = anticlockwiseRound(PORTALS.map(portal => portal.angle))
  const SLOTS = 6
  const chosenType = $derived(types.find(type => type.id === chosen))

  // The rings spin up when the window opens or something is chosen in it, and run out slowly.
  let home: HTMLElement
  let map: HTMLElement
  let shown = ''
  const still = () => document.documentElement.hasAttribute('data-reduce-motion')
  function spin(power: number) {
    if (!still()) map.querySelector('.device .gear')?.animate([{ rotate: '0deg' }, { rotate: `${-120 * power}deg` }], { duration: 1300, easing: 'cubic-bezier(.12,.7,.2,1)' })
  }
  $effect(() => {
    const now = choosing ? `${chosen} ${lights.map(light => `${light.angle}${light.other}`).join()}` : ''
    if (now && now !== shown) spin(shown ? 0.25 : 0.8)
    shown = now
  })

  /** While choosing, the device and its orbs move up and shrink as far as needed to stay clear of the window below. */
  function fit() {
    if (!map) return
    if (!choosing) {
      map.style.translate = map.style.scale = ''
      return
    }
    const d = map.offsetWidth
    const o = parseFloat(getComputedStyle(map).getPropertyValue('--o'))
    const r = d / 2 + o / 2 + 22
    // How far the orbs reach above, below and to the side of the device's middle, with their names; the chosen one grown.
    let [above, below, side] = [d / 2 + 20, d / 2 + 20, 0]
    for (const orb of map.querySelectorAll<HTMLElement>('.typeorb')) {
      const a = (parseFloat(orb.style.getPropertyValue('--a')) * Math.PI) / 180
      const grow = orb.classList.contains('chosen') ? 1.32 : 1
      const [x, y, half] = [r * Math.sin(a), -r * Math.cos(a), (o * grow) / 2]
      const tag = orb.querySelector<HTMLElement>('.tag')!
      const name = tag.offsetHeight + 6 * grow
      const up = orb.classList.contains('up')
      above = Math.max(above, -y + half + (up ? name : 0))
      below = Math.max(below, y + half + (up ? 0 : name))
      side = Math.max(side, Math.abs(x) + Math.max(half, tag.offsetWidth / 2))
    }
    const [top, bottom] = [12, home.clientHeight - windowRoom - 10]
    const s = Math.min(1, (bottom - top) / (above + below), side ? (home.clientWidth / 2 - 8) / side : 1)
    map.style.translate = `0 ${top + (bottom - top - (above + below) * s) / 2 + above * s - (map.offsetTop + d / 2)}px`
    map.style.scale = String(s)
  }
  const refit = () => void tick().then(fit)
  $effect(() => {
    choosing
    chosen
    windowRoom
    refit()
  })

  /** "To the table": the chosen orb goes into the device's core. Gives the core's place, for the start screen to open out of. */
  let typeOrbs: TypeOrbs | undefined = $state()
  export async function sendIn(): Promise<DOMRect> {
    const core = map.querySelector('.core')!.getBoundingClientRect()
    await typeOrbs?.sendIn(core, still())
    if (!still()) spin(1.6)
    return core
  }

  function go(area: Area, portal: HTMLElement) {
    takeOff('way-back', area, portal.querySelector('.orb')!)
    onGo(area)
  }

  // Back from an area: its orb flies home from the way back.
  onMount(() => {
    const flight = land('home')
    const orb = flight && map.querySelector<HTMLElement>(`.portal[data-area="${flight.area}"] .orb`)
    if (flight && orb) void flyIn(orb, flight.from, -30)
  })

  // The glow inside the core while it is pressed.
  let pressed = $state(false)
</script>

<svelte:window onresize={fit} />

<div class="home" class:choosing bind:this={home}>
  <header><h1>Deck Atlas</h1></header>
  <div class="middle">
    <div class="map" bind:this={map}>
      <Device />
      {#each { length: SLOTS }, i (i)}
        <i class="seat-light" class:on={i < lights.length} class:other={lights[i]?.other} style:--a="{lights[i]?.angle ?? 0}deg"></i>
      {/each}
      <button
        type="button"
        class="core"
        class:lit={pressed}
        aria-label={battlefield.label}
        disabled={choosing}
        onclick={onCore}
        onpointerdown={() => (pressed = true)}
        onpointerup={() => (pressed = false)}
        onpointercancel={() => (pressed = false)}
        onpointerleave={() => (pressed = false)}
      >
        <battlefield.Icon />
        {#if choosing}<b>New game</b><small>{chosenType?.line}</small>{:else}<b>{battlefield.label}</b><small>{battlefield.hint}</small>{/if}
      </button>
      {#each PORTALS as { area, angle }, i (area.id)}
        <span class="beam" style:--a="{angle}deg"></span>
        <button
          type="button"
          class="ring-orb portal"
          class:up={angle === 0}
          data-area={area.id}
          aria-label={area.label}
          tabindex={choosing ? -1 : 0}
          style:--a="{angle}deg"
          onclick={event => go(area.id, event.currentTarget)}
        >
          <Orb anticlockwise={portalTurns[i]}><area.Icon /></Orb>
          <span class="tag"><b>{area.label}</b><small>{area.hint}</small></span>
        </button>
      {/each}
      {#if choosing}
        <TypeOrbs bind:this={typeOrbs} {types} {chosen} {onType} {onCommit} onMore={() => spin(0.6)} onPlaced={refit} />
      {/if}
    </div>
  </div>
  {#if lastGame}
    <button type="button" class="last" tabindex={choosing ? -1 : 0} onclick={() => onGo('chronicle')}>
      <small>Last game, {lastGame.when}</small>{lastGame.text}
    </button>
  {/if}
</div>

<style>
  .home {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 22px 20px;
    color: var(--text);
    animation: area-in 0.14s;
  }
  h1 {
    margin: 0;
    font-size: 22px;
    font-weight: 700;
    text-align: center;
  }
  header,
  .last {
    transition: opacity 0.3s;
  }
  .choosing header,
  .choosing .last {
    opacity: 0;
    pointer-events: none;
  }
  /* The latest game, at the bottom as in the mockup. */
  .last {
    min-height: 56px;
    max-width: 100%;
    padding: 8px 20px;
    border: 0;
    border-radius: 16px;
    background: none;
    color: var(--text);
    font-size: 15px;
    font-weight: 600;
    text-align: center;
  }
  .last small {
    display: block;
    font-size: 13px;
    font-weight: 400;
  }
  .last:active {
    background: var(--raised);
  }
  small {
    font-size: 12px;
    color: var(--soft);
  }
  .middle {
    flex: 1;
    min-height: 0;
    width: 100%;
    display: grid;
    place-items: center;
  }
  /* The portals (orbs of --o) stand 22 px clear of the device, Settings and Chronicle down at --a1. The group of device and portals is taller
     above than below, so the device moves down by the difference. */
  .map {
    --o: 72px;
    --a1: 140deg;
    --r: calc(var(--d) / 2 + var(--o) / 2 + 22px);
    position: relative;
    width: var(--d);
    height: var(--d);
    margin-top: calc(var(--r) * (1 + cos(var(--a1))) - 18px);
    transition: translate 0.55s var(--spring), scale 0.55s var(--spring);
  }
  .map > :global(*) {
    position: absolute;
  }

  .core {
    inset: calc((100% - var(--core)) / 2);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    isolation: isolate;
    overflow: hidden;
    border: 0;
    border-radius: 50%;
    background: var(--raised);
    color: var(--text);
    transition: scale 0.35s var(--spring);
  }
  .core > :global(svg) {
    width: 26px;
    height: 26px;
    color: var(--portal);
  }
  .core b {
    font-size: 16px;
  }
  .core.lit {
    scale: 0.96;
  }
  .core:disabled {
    cursor: default;
  }
  /* A soft glow inside while it is pressed, or a mouse is over it: light blue in the middle, grey towards the rim, nothing outside. */
  .core::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    border-radius: 50%;
    opacity: 0;
    transition: opacity 0.3s;
    background: radial-gradient(circle, rgb(134 208 238 / 0.5), rgb(134 208 238 / 0.2) 42%, rgb(134 208 238 / 0) 70%);
  }
  .core.lit::before {
    opacity: 1;
  }
  @media (hover: hover) {
    .core:not(:disabled):hover::before {
      opacity: 1;
    }
  }

  /* Short lines from the device towards its portals */
  .beam {
    left: 50%;
    bottom: 50%;
    width: 2px;
    height: calc(var(--d) / 2 + 12px);
    translate: -50% 0;
    transform-origin: 50% 100%;
    rotate: var(--a);
    pointer-events: none;
    background: linear-gradient(#5b6069 12px, transparent 12px);
    transition: opacity 0.3s;
  }
  .choosing .beam {
    opacity: 0;
  }

  /* The portals stand on the ring round the device (ring-orb.css), where the types of game come out while choosing. */
  .portal {
    --icon: 18px;
  }
  .choosing .portal {
    --r: calc(var(--d) * 0.2);
    scale: 0.2;
    opacity: 0;
    pointer-events: none;
  }

  /* A light for every seat of the new game, where it is at the table */
  .seat-light {
    left: calc(50% - 15px);
    top: calc(50% - 15px);
    width: 30px;
    height: 30px;
    border-radius: 50%;
    border: 6px solid var(--color-bg);
    background: var(--portal);
    opacity: 0;
    scale: 0.2;
    transform: rotate(var(--a)) translateY(0);
    transition: transform 0.5s var(--spring), scale 0.4s var(--spring), opacity 0.25s;
    pointer-events: none;
  }
  .seat-light.other {
    background: #c3c8d0;
  }
  .choosing .seat-light.on {
    opacity: 1;
    scale: 1;
    transform: rotate(var(--a)) translateY(calc(var(--d) * -0.5));
  }

  @media (max-height: 700px) {
    .core b {
      font-size: 13px;
    }
    .core small {
      display: none;
    }
  }
  @keyframes area-in {
    from {
      opacity: 0;
    }
  }
</style>
