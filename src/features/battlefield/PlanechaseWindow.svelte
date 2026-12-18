<script lang="ts">
  import { FlipHorizontal2, Undo2, X } from '@lucide/svelte'
  import { untrack } from 'svelte'
  import { costOf, currentOf, faceOf, type PlanarDeck } from '../../core/planar-deck'
  import { counterOf, isPhenomenon, type Part } from '../../core/planes'
  import type { Running } from '../../core/running'
  import HoldButton from '../../ui/HoldButton.svelte'
  import Overlay from '../../ui/Overlay.svelte'
  import { planeCards } from '../../ui/planes.svelte'
  import './planechase.css'
  import PlaneFace from './PlaneFace.svelte'
  import PlanePicture from './PlanePicture.svelte'
  import PlaneText from './PlaneText.svelte'
  import type { RunningGame } from './running-game.svelte'
  import { FACING, type Place, type Side } from './table-layout'
  import TapButton from './TapButton.svelte'

  /**
   * Planechase at the table (et-29, Norman's pick P2 with the full text): the current plane's text, the planar die as the Roll button with
   * what the next roll costs, and Planeswalk. It opens facing whoever's turn it is, the planar controller (CR 901.6); the arrows turn it.
   * "Show card" shows the card's picture in the same window. With burn-in protection: black, text only, wandering, and it closes
   * itself after a minute untouched.
   */
  interface Props {
    game: RunningGame
    deck: PlanarDeck
    running: Running
    places: Place[]
    amoled: boolean
    onClose: () => void
  }

  const { game, deck, running, places, amoled, onClose }: Props = $props()

  const sides = $derived<Side[]>([...new Set(places.map(place => place.side))])
  let side = $state<Side>(untrack(() => places[running.table.active ?? 0].side))
  const flip = () => (side = sides[(sides.indexOf(side) + 1) % sides.length])
  const sideways = $derived(side === 'left' || side === 'right')

  const cards = $derived(planeCards.byId)
  const id = $derived(currentOf(deck))
  const card = $derived(id === null ? null : (cards[id] ?? null))
  const turn = $derived(game.planeTurn)
  const face = $derived(faceOf(deck, turn))
  const cost = $derived(costOf(deck, turn))
  const phenomenon = $derived(card !== null && isPhenomenon(card))
  const counter = $derived(card ? counterOf(card) : null)
  const earlier = $derived(deck.before ? cards[deck.before.order[0]]?.name : undefined)
  /** The paragraph that matters now: chaos after a roll of chaos, what leaving does after a roll of planeswalk, what arriving does just after. */
  const marked = $derived<Part[]>([face === 'chaos' && 'chaos', face === 'planeswalk' && 'leave', deck.before && 'arrive'].filter(part => part !== false && part !== null) as Part[])

  // "Show card": the picture inside this window. A tap beside it, or Back, goes back to the text first. The counters on the plane: a
  // tap adds one, holding corrects them. Both end with the plane.
  let picture = $state(false)
  let correcting = $state(false)
  $effect(() => {
    id
    picture = false
    correcting = false
  })
  const close = () => (picture ? (picture = false) : onClose())

  // Burn-in protection: the window wanders a pixel every 2 seconds, never while a finger is down, and closes after a minute untouched.
  let shift = $state([0, 0])
  let fingers = 0
  let quietSince = Date.now()
  $effect(() => {
    if (!amoled) return
    let step = 0
    const timer = setInterval(() => {
      if (Date.now() - quietSince >= 60_000) return onClose()
      if (fingers > 0) return
      step++
      shift = [Math.round(3 * Math.sin(step / 5)), Math.round(3 * Math.sin(step / 7))]
    }, 2000)
    return () => clearInterval(timer)
  })
  const touched = () => ((fingers += 1), (quietSince = Date.now()))
  const lifted = () => ((fingers = Math.max(0, fingers - 1)), (quietSince = Date.now()))
</script>

<Overlay onClose={close}>
  <div
    class="pc"
    class:side={sideways}
    class:amoled
    style:--turn="{FACING[side]}deg"
    style:--shift-x="{shift[0]}px"
    style:--shift-y="{shift[1]}px"
    role="dialog"
    tabindex="-1"
    aria-modal="true"
    aria-label="Planechase"
    onpointerdown={touched}
    onpointerup={lifted}
    onpointercancel={lifted}
  >
    <div class="head">
      <div class="title">
        <h2>{card?.name ?? 'Planechase'}</h2>
        {#if earlier}
          <TapButton class="tap-area sublink" onTap={() => game.backPlane()}><Undo2 size={15} aria-hidden="true" />Back to {earlier}</TapButton>
        {:else}
          <p>{card?.type ?? (id === null ? 'No plane cards on this phone' : 'This card isn’t on this phone any more')}</p>
        {/if}
      </div>
      <TapButton class="tap-area round" aria-label="Turn to another side" onTap={flip}><FlipHorizontal2 size={20} /></TapButton>
      <TapButton class="tap-area round" aria-label="Close" onTap={onClose}><X size={20} /></TapButton>
    </div>

    {#if picture && card}
      <PlanePicture {card} onBack={() => (picture = false)} />
    {:else}
      <div class="body">
        <div class="reading">
          <div class="text">
            {#if deck.shuffled}<p class="note">Every plane visited: the deck is shuffled again.</p>{/if}
            {#if phenomenon}<p class="note">Phenomenon: do what it says, then go on to the next plane.</p>{/if}
            {#if card}
              <PlaneText {card} {marked} />
            {:else}
              <p class="note">The die works. Play with paper planes, or keep the cards on Wi-Fi: Settings › Battlefield › Planechase.</p>
            {/if}
            {#if counter}
              {#if correcting}
                <div class="correct">
                  <HoldButton class="step" aria-label="Fewer {counter} counters" onPress={amount => game.setPlaneCounters(deck.counters - amount)}>−</HoldButton>
                  <b>{deck.counters}</b>
                  <HoldButton class="step" aria-label="More {counter} counters" onPress={amount => game.setPlaneCounters(deck.counters + amount)}>+</HoldButton>
                  <TapButton class="pill" onTap={() => (correcting = false)}>Done</TapButton>
                </div>
              {:else}
                <TapButton class="counter" onTap={() => game.setPlaneCounters(deck.counters + 1)} onHold={() => (correcting = true)}>
                  <b>{deck.counters}</b>{counter} counter{deck.counters === 1 ? '' : 's'}
                </TapButton>
              {/if}
            {/if}
          </div>
          {#if card && !amoled}
            <TapButton class="tap-area sublink show" onTap={() => (picture = true)}>Show card</TapButton>
          {/if}
        </div>
        <div class="actions">
          {#if phenomenon}
            <TapButton once class="tile main" onTap={() => game.planeswalk()}><PlaneFace face="planeswalk" /><small>Done: next plane</small></TapButton>
          {:else}
            <TapButton once class={['tile die', { main: face !== 'planeswalk' }]} aria-label="Roll the planar die, {cost === 0 ? 'free' : `costs ${cost}`}" onTap={() => game.rollPlanes()}>
              {#key `${deck.turn} ${deck.rolls}`}<span class="shown" class:rolled={face !== null}><PlaneFace face={face ?? 'die'} /></span>{/key}
              <small>Roll · {cost === 0 ? 'free' : `costs ${cost}`}</small>
            </TapButton>
            <span class="sr-only" role="status">{face === null ? '' : `Rolled ${face}`}</span>
            {#if id !== null}
              <TapButton once class={['tile', { main: face === 'planeswalk' }]} onTap={() => game.planeswalk()}><PlaneFace face="planeswalk" /><small>Planeswalk</small></TapButton>
            {/if}
          {/if}
        </div>
      </div>
    {/if}
    {#if card}<p class="credit">{picture ? `Art by ${card.artist}, from` : 'From'} Scryfall. ™ &amp; © Wizards of the Coast</p>{/if}
  </div>
</Overlay>
