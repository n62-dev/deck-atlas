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
  import { fitMap } from './fit-map'
  import { flyIn, land, takeOff } from './flight'
  import HomeCore from './HomeCore.svelte'
  import HomeTitle from './HomeTitle.svelte'
  import Orb from './Orb.svelte'
  import { anticlockwiseRound, LOWEST } from './orbs'
  import './ring-orb.css'
  import TypeOrbs, { type TypeOrb } from './TypeOrbs.svelte'

  /**
   * The home screen, from mockups/device-family.html: the atlas device with Battlefield at its core and the other areas as portals around
   * it, small orbs 22 px clear of it. While a new game is chosen the portals draw back into the device and the types of game come out where
   * they were; the device moves up and shrinks as far as needed to stay clear of the window below (sideways: to the left of it, fit-map.ts),
   * and shows a light for every seat.
   */
  interface Props {
    choosing: boolean
    /** One per seat of the new game, while choosing. */
    lights: Light[]
    groupName: string | null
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

  const { choosing, lights, groupName, lastGame, onGo, onCore, types, chosen, onType, onCommit, windowRoom }: Props = $props()

  const [atlas, , chronicle, settings] = AREAS
  /** Atlas at the top; Settings and Chronicle right and left, at --a1 clockwise from the top: evenly round, or beside the device sideways (style). */
  const PORTALS = [{ area: atlas, side: 0 }, { area: settings, side: 1 }, { area: chronicle, side: -1 }]
  const portalTurns = anticlockwiseRound(PORTALS.map(portal => portal.side * LOWEST))
  const SLOTS = 6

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

  /** While choosing, the device and its orbs move up and shrink to stay clear of the window below; otherwise only where nothing else fits. */
  const fit = () => map && fitMap(map, home, choosing, windowRoom)
  const refit = () => void tick().then(fit)
  $effect(() => {
    void [choosing, chosen, windowRoom, groupName, lastGame]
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
</script>

<svelte:window onresize={fit} />

<div class="home" class:choosing bind:this={home}>
  <header><HomeTitle {groupName} /></header>
  <div class="middle">
    <div class="map" bind:this={map}>
      <Device />
      {#each { length: SLOTS }, i (i)}
        <i class="seat-light" class:on={i < lights.length} class:other={lights[i]?.other} style:--a="{lights[i]?.angle ?? 0}deg"></i>
      {/each}
      <HomeCore {choosing} onclick={onCore} />
      {#each PORTALS as { area, side }, i (area.id)}
        <span class="beam" style:--a="calc(var(--a1) * {side})"></span>
        <button
          type="button"
          class="ring-orb portal"
          class:up={side === 0}
          data-area={area.id}
          aria-label={area.label}
          tabindex={choosing ? -1 : 0}
          style:--a="calc(var(--a1) * {side})"
          onclick={event => go(area.id, event.currentTarget)}
        >
          <Orb anticlockwise={portalTurns[i]}><area.Icon /></Orb>
          <span class="tag"><b>{area.label}</b></span>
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
    container-type: size;
  }
  /* The portals (orbs of --o) stand 22 px clear of the device (on a ring of radius --r), Settings and Chronicle down at --a1, evenly round
     it. The group is taller above than below, so the device moves down by the difference. The device (--d, 150 to 280 px) is as big as the
     room in .middle allows the ring: across, the side portals' names up to 88 px wide, 8 px from the screen's edge (12 px into home's
     padding); down, the orbs, a 24 px name above Atlas and below the others, and the 18 px taken off margin-top. Where even 150 px is too big
     (Chrome's zoom), fit-map.ts shrinks the whole group. */
  .map {
    --o: 72px;
    --a1: 120deg; /* LOWEST in orbs.ts */
    --d: clamp(150px, 2 * min((100cqw - 64px) / 2 / sin(var(--a1)), (100cqh - var(--o) - 66px) / (1 - cos(var(--a1)))) - var(--o) - 44px, 280px);
    --core: calc(var(--d) * 0.56);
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

  @keyframes area-in {
    from {
      opacity: 0;
    }
  }

  /* Sideways (SIDEWAYS in fit-map.ts), down to about 300 px high: title, device, last game side by side. Chronicle and Settings stand beside
     the device (100°, not 120°), so it stays big enough for "Battlefield" in its core; the group is centred in the height. */
  @media (orientation: landscape) and (max-height: 560px) {
    .home {
      --d: min(50dvh, 280px);
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
      grid-template-rows: minmax(0, 1fr);
      align-items: center;
      column-gap: 12px;
      padding: 10px 20px;
    }
    /* As wide as the device with the portals and their names beside it. */
    .middle {
      grid-column: 2;
      align-self: stretch;
      width: calc(var(--d) * 0.985 + 220px);
    }
    .last {
      grid-column: 3;
    }
    .map {
      --a1: 100deg;
      --d: inherit; /* the size above */
      margin-top: calc(var(--r) * (1 + cos(var(--a1))));
    }
  }
</style>
