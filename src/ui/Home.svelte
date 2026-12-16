<script module lang="ts">
  /** A seat of the new game, as a light round the device: where it is at the table, and whether it is the second team. */
  export interface Light {
    angle: number
    other: boolean
  }
</script>

<script lang="ts">
  import { AREAS, type Area } from './areas'
  import Device from './Device.svelte'

  /**
   * The home screen, from mockups/3-atlas.html: the atlas device with Battlefield at its core and the other areas as portals around it.
   * While the window for a new game is open, the portals draw back, the device moves up and shows a light for every seat.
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
  }

  const { choosing, lights, lastGame, onGo, onCore }: Props = $props()

  const [atlas, battlefield, chronicle, settings] = AREAS
  /** Degrees, clockwise from the top. */
  const PORTALS = [
    { area: atlas, angle: 0 },
    { area: settings, angle: 120 },
    { area: chronicle, angle: 240 },
  ]
  const SLOTS = 6

  // The rings spin up when the window opens or something is chosen in it, and run out slowly.
  let map: HTMLElement
  let shown = ''
  $effect(() => {
    const now = choosing ? lights.map(light => `${light.angle}${light.other}`).join() : ''
    if (now && now !== shown && !document.documentElement.hasAttribute('data-reduce-motion')) {
      const power = shown ? 0.25 : 0.8
      map.querySelector('.gear')?.animate([{ rotate: '0deg' }, { rotate: `${-120 * power}deg` }], { duration: 1300, easing: 'cubic-bezier(.12,.7,.2,1)' })
    }
    shown = now
  })
</script>

<div class="home" class:choosing>
  <header><h1>Deck Atlas</h1></header>
  <div class="middle">
    <div class="map" bind:this={map}>
      <Device turning />
      {#each { length: SLOTS }, i (i)}
        <i class="seat-light" class:on={i < lights.length} class:other={lights[i]?.other} style:--a="{lights[i]?.angle ?? 0}deg"></i>
      {/each}
      <button type="button" class="core" aria-label={battlefield.label} disabled={choosing} onclick={onCore}>
        <battlefield.Icon /><b>{battlefield.label}</b><small>{battlefield.hint}</small>
      </button>
      {#each PORTALS as { area, angle } (area.id)}
        <span class="beam" style:--a="{angle}deg"></span>
        <button type="button" class="portal" class:top={angle === 0} aria-label={area.label} tabindex={choosing ? -1 : 0} style:--a="{angle}deg" onclick={() => onGo(area.id)}>
          <span class="ring"><area.Icon /></span><b>{area.label}</b><small>{area.hint}</small>
        </button>
      {/each}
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
    display: grid;
    place-items: center;
  }
  /* The Atlas portal stands higher above the device than the other two below it, so the device sits a little low. */
  .map {
    position: relative;
    width: var(--d);
    height: var(--d);
    margin-top: calc(var(--d) * 0.34);
    transition: translate 0.55s var(--spring), scale 0.55s var(--spring);
  }
  .map > :global(*) {
    position: absolute;
  }
  .choosing .map {
    translate: 0 max(-24vh, -190px);
  }

  .core {
    inset: calc((100% - var(--core)) / 2);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    border: 0;
    border-radius: 50%;
    background: var(--raised);
    color: var(--text);
    transition: scale 0.35s var(--spring);
  }
  .core :global(svg) {
    width: 26px;
    height: 26px;
    color: var(--portal);
  }
  .core b {
    font-size: 16px;
  }
  .core:active {
    scale: 0.94;
  }
  .core:disabled {
    cursor: default;
  }

  /* Short lines from the device to its portals */
  .beam {
    left: 50%;
    bottom: 50%;
    width: 2px;
    height: calc(var(--d) * 0.68 - 38px);
    translate: -50% 0;
    transform-origin: 50% 100%;
    rotate: var(--a);
    pointer-events: none;
    background: linear-gradient(#5b6069 14px, transparent 14px);
    transition: opacity 0.3s;
  }
  .choosing .beam {
    opacity: 0;
  }

  .portal {
    --r: calc(var(--d) * 0.68);
    left: 50%;
    top: 50%;
    width: 88px;
    display: flex;
    flex-direction: column;
    align-items: center;
    white-space: nowrap;
    border: 0;
    padding: 0;
    background: none;
    color: var(--text);
    translate: calc(-50% + var(--r) * sin(var(--a))) calc(-38px + var(--r) * -1 * cos(var(--a)));
    transition: translate 0.5s var(--spring), scale 0.5s var(--spring), opacity 0.3s;
  }
  .portal b {
    margin-top: 7px;
    font-size: 15px;
  }
  .portal.top {
    flex-direction: column-reverse;
    translate: -50% calc(-100% + 38px - var(--r));
  }
  .portal.top b {
    margin: 0 0 7px;
  }
  .ring {
    width: 76px;
    height: 76px;
    border-radius: 50%;
    display: grid;
    place-content: center;
    background: var(--raised);
    transition: scale 0.35s var(--spring);
  }
  .ring :global(svg) {
    width: 27px;
    height: 27px;
    color: var(--portal);
  }
  .portal:active .ring {
    scale: 0.92;
  }
  .choosing .portal {
    --r: calc(var(--d) * 0.2);
    scale: 0.2;
    opacity: 0;
    pointer-events: none;
  }
  .choosing .portal.top {
    translate: -50% -50%;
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
    .choosing .map {
      translate: 0 -30vh;
      scale: 0.8;
    }
  }
  @keyframes area-in {
    from {
      opacity: 0;
    }
  }
</style>
