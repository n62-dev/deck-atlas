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
    /** "More" was tapped, or the orbs changed places: the device spins, and fits itself again. */
    onMore: () => void
    onPlaced: () => void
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
  $effect(() => {
    void places
    onPlaced()
  })

  /** "To the table": the chosen orb goes into the device's core, at `core` on the screen. */
  export async function sendIn(core: DOMRect, still: boolean): Promise<void> {
    const orb = group.querySelector<HTMLElement>('.chosen .orb')
    if (!orb || still) return
    const box = orb.getBoundingClientRect()
    const grown = box.width / orb.offsetWidth
    const [dx, dy] = [(core.x + core.width / 2 - box.x - box.width / 2) / grown, (core.y + core.height / 2 - box.y - box.height / 2) / grown]
    orb.querySelector('.gear')?.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(-300deg)' }], { duration: 900, easing: 'ease-in' })
    await orb.animate([{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(${core.width / box.width})` }], {
      duration: 480,
      easing: 'cubic-bezier(.5,0,.25,1)',
      fill: 'forwards',
    }).finished
  }

  /**
   * The way back: when the window closes, the orbs go back into the device the way they came out (`.back` in the style). Only when home
   * stays; going to the table or another area takes them away at once. Taps go to the portals coming out meanwhile, since Svelte makes
   * the leaving orbs inert. Nothing moves with Reduce motion.
   */
  function flyBack(node: HTMLElement) {
    if (document.documentElement.hasAttribute('data-reduce-motion')) return {}
    // tick(1) also comes when the window opens again before they are in: then they stand where they were.
    return { duration: 650, tick: (t: number) => node.classList.toggle('back', t < 1) }
  }
</script>

<div class="types" role="group" aria-label="Type of game" bind:this={group} out:flyBack>
  {#each places as type, i (type?.id ?? `more ${ring.page}`)}
    <button
      type="button"
      class="ring-orb typeorb"
      class:up={Math.abs(angles[i]) < 90}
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
    --icon: 22px;
    --hub: 24%;
    --hub-bg: var(--raised);
    --hub-color: var(--portal);
    animation: come-out 0.5s var(--spring) calc(var(--i) * 30ms) backwards;
  }
  .typeorb.chosen {
    --hub: 20%;
    --hub-bg: var(--strong);
    --hub-color: var(--on-strong);
    z-index: 1;
    scale: 1.32;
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
    scale: calc(1 / 1.32);
    transform-origin: 50% 0;
  }
  .chosen.up .tag {
    transform-origin: 50% 100%;
  }
  @keyframes come-out {
    from {
      translate: -50% -50%;
      scale: 0.2;
      opacity: 0;
    }
  }
  /* Back in, as they came out: the same way and timing, with the spring's curve run backwards. */
  .types:global(.back) .typeorb {
    animation: go-in 0.5s cubic-bezier(0.5, 0, 0.7, -0.5) calc(var(--i) * 30ms) forwards;
  }
  @keyframes go-in {
    to {
      translate: -50% -50%;
      scale: 0.2;
      opacity: 0;
    }
  }
</style>
