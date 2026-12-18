<script lang="ts">
  import { onMount, tick } from 'svelte'
  import { MediaQuery } from 'svelte/reactivity'
  import { AREAS, type Area } from './areas'
  import Device from './Device.svelte'
  import { fitMap, SIDEWAYS, SIDEWAYS_A1 } from './fit-map'
  import { flyIn, land, takeOff } from './flight'
  import HomeCore from './HomeCore.svelte'
  import HomeOrbits from './HomeOrbits.svelte'
  import HomeTitle from './HomeTitle.svelte'
  import Orb from './Orb.svelte'
  import { anticlockwiseRound, LOWEST } from './orbs'
  import './ring-orb.css'
  import Sockets from './Sockets.svelte'
  import TypeOrbs, { type TypeOrb } from './TypeOrbs.svelte'

  /**
   * The home screen, from mockups/device-family.html: the atlas device with Battlefield at its core and the other areas as portals around
   * it, small orbs 22 px clear of it. While a new game is chosen the portals draw back into the device and the types of game come out where
   * they were; the device moves up and shrinks as far as needed to stay clear of the window below (sideways: to the left of it, fit-map.ts),
   * and shows a light for every seat (Device.svelte).
   */
  interface Props {
    choosing: boolean
    /** How many seats the new game has while choosing, a light for each; 0 otherwise. */
    seats: number
    groupName: string | null
    /** With several groups on the phone, a tap on the group's name opens their list (et-28); null otherwise. */
    onGroups: (() => void) | null
    /** The line about the latest game, which opens its page in Chronicle (`onLastGame`, fb-7); null without one. */
    lastGame: { id: string; when: string; text: string } | null
    onLastGame: (id: string) => void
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

  const { choosing, seats, groupName, onGroups, lastGame, onLastGame, onGo, onCore, types, chosen, onType, onCommit, windowRoom }: Props = $props()

  const [atlas, , chronicle, settings] = AREAS
  /**
   * Settings at the top, Chronicle left and Atlas right, under a right thumb (Norman's L2, et-22): at --a1 clockwise from the top, evenly
   * round, or beside the device sideways (style).
   */
  const PORTALS = [{ area: settings, side: 0 }, { area: chronicle, side: -1 }, { area: atlas, side: 1 }]
  const portalTurns = anticlockwiseRound(PORTALS.map(portal => portal.side * LOWEST))

  // The sockets: where the portals stand, or while choosing where the type orbs do (the same places with three types, standing).
  const sideways = new MediaQuery(SIDEWAYS)
  let typePlaces = $state<number[]>([])
  const places = $derived(choosing && typePlaces.length ? typePlaces : PORTALS.map(({ side }) => side * (sideways.current ? SIDEWAYS_A1 : LOWEST)))

  // The rings turn on a little when the window opens or something is chosen in it.
  let home: HTMLElement
  let map: HTMLElement
  let device: Device | undefined = $state()
  let shown = ''
  const still = () => document.documentElement.hasAttribute('data-reduce-motion')
  const spin = (power: number) => device?.spin(power)
  $effect(() => {
    const now = choosing ? `${chosen} ${seats}` : ''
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

  /** "Enter": the chosen orb goes into the device's core. Gives the core's place, for the start screen to open out of. */
  let typeOrbs: TypeOrbs | undefined = $state()
  export async function sendIn(): Promise<DOMRect> {
    const core = map.querySelector('.core')!.getBoundingClientRect()
    await typeOrbs?.sendIn(core, still())
    spin(1.6)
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
  <header><HomeTitle {groupName} {onGroups} /></header>
  <div class="middle">
    <div class="map" bind:this={map}>
      <HomeOrbits />
      <Sockets angles={places} />
      <Device bind:this={device} {choosing} {seats} />
      <HomeCore {choosing} onclick={onCore} />
      {#each PORTALS as { area, side }, i (area.id)}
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
        <TypeOrbs bind:this={typeOrbs} {types} {chosen} {onType} {onCommit} onMore={() => spin(0.6)} onPlaced={angles => ((typePlaces = angles), refit())} />
      {/if}
    </div>
  </div>
  {#if lastGame}
    <button type="button" class="last" tabindex={choosing ? -1 : 0} onclick={() => onLastGame(lastGame.id)}>
      <small>Last game, {lastGame.when}</small>{lastGame.text}
    </button>
  {/if}
</div>

<style>
  /* Dark grey with a soft vignette in the corners (et-22), black with burn-in protection. The seat lights' rims take this grey. Clipped,
     so the orbits behind the device end at the screen's edges and never widen the page; `clip` scrolls nothing, and a window opened
     from home (the credits) still covers the whole screen. */
  .home {
    --color-bg: #121418;
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 22px 20px;
    color: var(--text);
    background: radial-gradient(ellipse 85% 70% at 50% 50%, transparent 55%, rgb(0 0 0 / 0.35)), var(--color-bg);
    overflow: hidden; /* where clip is missing (Safari before 16) */
    overflow: clip;
    animation: area-in 0.14s;
  }
  :global([data-amoled]) .home {
    --color-bg: #000;
    background: #000;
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
    /* The inner section's glow while choosing (Device.svelte, HomeCore.svelte; et-50): the core's pressed glow, a little stronger. */
    --inner-glow: radial-gradient(circle calc(var(--d) * 0.548), rgb(134 208 238 / 0.65), rgb(134 208 238 / 0.28) 42%, rgb(134 208 238 / 0) 70%);
    position: relative;
    width: var(--d);
    height: var(--d);
    margin-top: calc(var(--r) * (1 + cos(var(--a1))) - 18px);
    isolation: isolate;
    transition: translate 0.55s var(--settle-2), scale 0.55s var(--settle-2);
  }
  .map > :global(*) {
    position: absolute;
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
