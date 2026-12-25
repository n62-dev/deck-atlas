<script module lang="ts">
  /** A type of game, as an orb round the device while a new game is chosen. */
  export interface TypeOrb {
    id: string
    label: string
    /** The inside of a 24 by 24 SVG. */
    icon: string
    /** Under the orb while it is chosen. */
    line: string
  }
</script>

<script lang="ts">
  import Orb from './Orb.svelte'
  import { anticlockwiseRound, ringPage, typeAngles } from './orbs'
  import { settle } from './settle'
  import './ring-orb.css'

  /**
   * The types of game round the device on home, where the portals stood (mockups/device-family.html): at most 6, otherwise 5 and "More",
   * which turns to the next ones. The chosen one grows and turns blue; tapped again it goes to the table.
   */
  interface Props {
    /** In their order round the device. */
    types: TypeOrb[]
    chosen: string | null
    onType: (id: string) => void
    /** To the table: the chosen orb tapped again. */
    onCommit: () => void
    /** "More" was tapped: the device spins. */
    onMore: () => void
    /** The orbs took their places, at these angles: the device fits itself again, and its sockets go there. */
    onPlaced: (angles: number[]) => void
  }

  const { types, chosen, onType, onCommit, onMore, onPlaced }: Props = $props()

  // It opens on the page of types with the chosen one.
  const pageOfChosen = () => Math.max(0, Math.floor(types.findIndex(type => type.id === chosen) / 5))
  let page = $state(pageOfChosen())
  let group: HTMLElement
  const ring = $derived(ringPage(types, page))
  const places = $derived<(TypeOrb | null)[]>(ring.pages > 1 ? [...ring.shown, null] : ring.shown)
  const angles = $derived(typeAngles(places.length))
  const turns = $derived(anticlockwiseRound(angles))
  $effect(() => onPlaced(angles))

  /** "Enter": the chosen orb goes into the device's core, at `core` on the screen. */
  export async function sendIn(core: DOMRect, still: boolean): Promise<void> {
    const orb = group.querySelector<HTMLElement>('.chosen .orb')
    if (!orb || still) return
    const box = orb.getBoundingClientRect()
    const grown = box.width / orb.offsetWidth
    const [dx, dy] = [(core.x + core.width / 2 - box.x - box.width / 2) / grown, (core.y + core.height / 2 - box.y - box.height / 2) / grown]
    orb.querySelector('.gear')?.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(-300deg)' }], { duration: 900, easing: settle(4) })
    await orb.animate([{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(${core.width / box.width})` }], {
      duration: 480,
      easing: settle(6),
      fill: 'forwards',
    }).finished
  }

  /**
   * The way back: when the window closes and home stays, the orbs fade and shrink a little where they are (`[inert]` in the style),
   * while the portals come out. Svelte makes the leaving orbs inert, so taps go to the portals at once, and makes them live again if the
   * window opens before they are gone. Going to the table or another area takes them away at once. Nothing moves with Reduce motion.
   */
  function fadeAway(_node: HTMLElement) {
    return document.documentElement.hasAttribute('data-reduce-motion') ? {} : { duration: 200 }
  }
</script>

<div class="types" role="group" aria-label="Type of game" bind:this={group} out:fadeAway>
  {#each places as type, i (type?.id ?? `more ${ring.page}`)}
    <button
      type="button"
      class="ring-orb typeorb"
      class:up={Math.abs(angles[i]) < 90}
      class:beside={Math.abs(angles[i]) > 60 && Math.abs(angles[i]) < 100}
      class:left={angles[i] < 0}
      class:chosen={type !== null && type.id === chosen}
      aria-pressed={type === null ? undefined : type.id === chosen}
      aria-label={type?.label ?? `More types, ${ring.page + 1} of ${ring.pages}`}
      style:--a="{angles[i]}deg"
      style:--i={i}
      onclick={() => (type === null ? ((page = ring.page + 1), onMore()) : type.id === chosen ? onCommit() : onType(type.id))}
    >
      <Orb anticlockwise={turns[i]}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          {@html type?.icon ?? '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'}
        </svg>
      </Orb>
      <span class="tag"><b>{type?.label ?? 'More'}</b><small>{type?.line ?? `${ring.page + 1} of ${ring.pages}`}</small></span>
    </button>
  {/each}
</div>

<style>
  .types {
    display: contents;
  }
  /* They come out of the device where the portals went in. The chosen one grows and lights up. */
  .typeorb {
    --grow: 1.32;
    --icon: 22px;
    --hub: 24%;
    --hub-bg: var(--raised);
    --hub-color: var(--portal);
    animation: come-out 0.5s var(--settle-6) calc(var(--i) * 30ms) backwards;
  }
  /* Every other one settles a step less, so they don't move as one block. */
  .typeorb:nth-child(even) {
    animation-timing-function: var(--settle-4);
  }
  .typeorb.chosen {
    --hub: 20%;
    --hub-bg: var(--strong);
    --hub-color: var(--on-strong);
    z-index: 1;
    scale: var(--grow);
  }
  .chosen .tag b {
    color: var(--portal);
  }
  .typeorb .tag small {
    display: none;
  }
  .chosen .tag small {
    display: block;
  }
  .chosen .tag {
    scale: calc(1 / var(--grow));
    transform-origin: 50% 0;
  }
  .chosen.up .tag {
    transform-origin: 50% 100%;
  }
  /* Sideways the ring is small: the chosen orb grows less, and the names of the two at its sides stand below them on one line, outwards, clear
     of the orbs above; they leave out the second line. */
  @media (orientation: landscape) and (max-height: 560px) {
    .typeorb {
      --grow: 1.15;
    }
    .typeorb.beside > .tag {
      inset: calc(100% + 3px) auto auto 0;
      translate: none;
      max-width: none;
      transform-origin: 0 0;
    }
    .typeorb.beside.left > .tag {
      inset: calc(100% + 3px) 0 auto auto;
      transform-origin: 100% 0;
    }
    .typeorb.beside > .tag small {
      display: none;
    }
  }
  @keyframes come-out {
    from {
      translate: -50% -50%;
      scale: 0.2;
      opacity: 0;
    }
  }
  /* Leaving, see fadeAway. */
  .types:global([inert]) .typeorb {
    animation: fade-away 0.2s var(--settle-2) forwards;
  }
  @keyframes fade-away {
    to {
      transform: scale(0.8);
      opacity: 0;
    }
  }
</style>
