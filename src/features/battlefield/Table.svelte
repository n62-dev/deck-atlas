<script lang="ts">
  import { Menu } from '@lucide/svelte'
  import { onDestroy, onMount, untrack } from 'svelte'
  import { amoledMode, showsArt, type Preferences } from '../../core/preferences'
  import type { Running } from '../../core/running'
  import { lookUpArt, type CardArt } from '../../ui/card-art'
  import Device, { arc } from '../../ui/Device.svelte'
  import { bonusesLeft, isActive } from '../../core/table'
  import { warningsOf } from '../../core/warnings'
  import Art from './Art.svelte'
  import { clockText } from './clock'
  import { ICONS } from './icons'
  import { Lights } from './lights.svelte'
  import PlayerWindow from './PlayerWindow.svelte'
  import type { RunningGame } from './running-game.svelte'
  import SlimDevice from './SlimDevice.svelte'
  import { shortWay } from './slim-outline'
  import { columnEnd, FACING, gridArea, placesFor, rowsFor, slimDevice, underStrip } from './table-layout'
  import TableMenu from './TableMenu.svelte'
  import './table.css'
  import './slim-table.css'
  import TapButton from './TapButton.svelte'
  import Tile from './Tile.svelte'
  import './amoled.css'
  import { place, STEP_SECONDS } from './wander'

  const { game, running, prefs }: { game: RunningGame; running: Running; prefs: Preferences } = $props()

  const table = $derived(running.table)
  const count = $derived(table.seats.length)
  const places = $derived(placesFor(count))
  const slim = $derived(slimDevice(count))
  const nobody = $derived(table.active === null)
  const choosing = $derived(game.choosingSecond)
  const partners = $derived(table.seats.some(seat => seat.tax.length === 2))
  const facing = $derived(table.active === null ? 0 : FACING[places[table.active].side])
  const sideways = $derived(Math.abs(facing) === 90)

  let menu = $state(false)
  /** The seat whose player window is open. */
  let opened = $state<number | null>(null)
  const SkyIcon = $derived(table.sky ? ICONS[table.sky] : null)
  // The game timer, once a second.
  let now = $state(Date.now())
  $effect(() => {
    if (!prefs.timer) return
    now = Date.now()
    const tick = setInterval(() => (now = Date.now()), 1000)
    return () => clearInterval(tick)
  })

  // Commander art (Settings, Display), never in AMOLED mode: looked up on this phone, and again when the connection comes back. Who is out
  // has a plain tile under the gravestone.
  const art = $derived(showsArt(prefs))
  let found = $state.raw<Record<string, CardArt>>({})
  let online = $state(0)
  $effect(() => {
    if (!art) return
    online
    let current = true
    void lookUpArt(game.commanderNames.flat()).then(pictures => current && (found = pictures))
    return () => (current = false)
  })
  const picturesOf = (seat: number): CardArt[] =>
    art && table.seats[seat]?.out === null ? (game.commanderNames[seat] ?? []).flatMap(name => found[name] ?? []) : []

  // AMOLED mode: what nobody needs is hidden and comes back for a while after a touch: on a tile, that tile's, and on the big button or
  // where the symbols beside it are, those symbols'. A change of warning lights the tile's border for a while.
  const amoled = $derived(amoledMode(prefs))
  const lights = new Lights()
  onDestroy(() => lights.stop())
  let warned: string[] = []
  $effect(() => {
    const now = table.seats.map(seat => {
      const worst = prefs.warnings ? warningsOf(seat)[0] : undefined
      return `${worst?.kind} ${worst?.danger} ${seat.out !== null}`
    })
    untrack(() => now.forEach((state, i) => warned[i] !== undefined && warned[i] !== state && lights.light(`fresh ${i}`)))
    warned = now
  })

  // And what stays lit wanders (wander.ts), never while a finger is down. Its clock starts from the time of day, so every game starts elsewhere.
  let clock = (Date.now() / 1000) % 10_000
  const fingers = new Set<number>()
  function touched(event: PointerEvent) {
    fingers.add(event.pointerId)
    const seat = (event.target as Element).closest('.seat')
    if (amoled && seat) lights.light(`seat ${seat.getAttribute('data-player-id')}`)
  }
  const lifted = (event: PointerEvent) => fingers.delete(event.pointerId)
  const wander = () => place(element, clock, amoled)
  $effect(() => {
    if (!amoled) return
    const step = setInterval(() => {
      if (fingers.size > 0) return
      clock += STEP_SECONDS
      wander()
    }, STEP_SECONDS * 1000)
    return () => clearInterval(step)
  })
  // Sizes change with every number, and the sum of quick taps comes and goes.
  $effect(() => {
    table
    game.quick
    amoled
    untrack(wander)
  })

  /** In AMOLED mode the first tap where the symbols beside the big button are only brings them back. */
  function unfolded(): boolean {
    const folded = amoled && !lights.has('strip')
    lights.light('strip')
    return !folded
  }

  let hint = $state(false)
  let hintTimer: ReturnType<typeof setTimeout>
  function endTurn() {
    lights.light('strip')
    if (!nobody) return game.endTurn()
    hint = true
    clearTimeout(hintTimer)
    hintTimer = setTimeout(() => (hint = false), 2600)
  }

  /** Whoever may be tapped to start, or to be second: they are the neighbours of the first seat, one on each side. */
  function choiceOf(seat: number): 'starts' | 'second' | null {
    if (nobody) return 'starts'
    if (!choosing || table.first === null) return null
    return seat === (table.first + 1) % count || seat === (table.first + count - 1) % count ? 'second' : null
  }
  function choose(seat: number) {
    if (nobody) return game.chooseFirst(seat)
    // The one after the first, clockwise, makes the turns go clockwise; the other one, the other way.
    game.chooseFirst(table.first!, seat === (table.first! + 1) % count ? 'clockwise' : 'counterclockwise')
  }

  // The light of the big button falls into the corner of the tile whose turn it is, and the arc round the device behind it points there.
  let element: HTMLDivElement
  let strip: HTMLDivElement
  /** Where the arc points, in times round from the top. It counts on over the top, so that it always turns the short way. */
  let turned = $state(0)
  let pointed = false
  function aim() {
    const middle = strip.querySelector('.middle')!.getBoundingClientRect()
    const [mx, my] = [middle.x + middle.width / 2, middle.y + middle.height / 2]
    const lit: DOMRect[] = []
    element.querySelectorAll<HTMLElement>('.seat').forEach(tile => {
      const box = tile.getBoundingClientRect()
      tile.style.setProperty('--lx', `${((mx - box.x) / box.width) * 100}%`)
      tile.style.setProperty('--ly', `${((my - box.y) / box.height) * 100}%`)
      if (tile.classList.contains('turn')) lit.push(box)
    })
    if (slim || lit.length === 0) return
    const x = lit.reduce((sum, box) => sum + box.x + box.width / 2, 0) / lit.length - mx
    const y = lit.reduce((sum, box) => sum + box.y + box.height / 2, 0) / lit.length - my
    const to = Math.atan2(x, -y) / (2 * Math.PI)
    turned = pointed ? shortWay(turned, to) : to
    pointed = true
  }
  onMount(aim)
  $effect(() => {
    count
    table.active
    untrack(aim)
  })
</script>

<svelte:window
  onresize={() => {
    aim()
    wander()
  }}
  onpointerup={lifted}
  onpointercancel={lifted}
  onblur={() => fingers.clear()}
  ononline={() => online++}
/>

<div class="table" class:duel={count === 2} class:deep={count === 5} class:slim class:partners bind:this={element} style:grid-template-rows={rowsFor(count)} onpointerdowncapture={touched}>
  {#if slim}
    {#each table.seats as seat, i (i)}
      {@const pictures = picturesOf(i)}
      <div class="tile-back" class:is-out={seat.out !== null} style:grid-area={gridArea(places[i])}>
        {#if pictures.length > 0}<Art {pictures} side={places[i].side} />{/if}
      </div>
    {/each}
    <SlimDevice active={table.active} />
  {/if}

  {#each table.seats as _, i (i)}
    <Tile
      index={i}
      {places}
      names={game.names}
      seats={table.seats}
      markers={table.markers}
      active={isActive(table, i)}
      sides={table.sides}
      choice={choiceOf(i)}
      bonuses={bonusesLeft(table, i)}
      quick={game.quick?.seat === i ? game.quick.total : null}
      under={underStrip(places, i)}
      columnEnd={columnEnd(places, i)}
      warn={prefs.warnings}
      awake={lights.has(`seat ${i}`)}
      fresh={lights.has(`fresh ${i}`)}
      graveSeed={game.startedAt}
      pictures={picturesOf(i)}
      ownArt={!slim}
      onLife={delta => game.changeLife(i, delta)}
      onOpen={() => (opened = i)}
      onBonus={bonus => game.useBonus(i, bonus)}
      onChoose={() => choose(i)}
      onOut={() => game.knockOutAtLimit(i)}
      onStillIn={() => game.stillIn(i)}
      onBackIn={() => game.backIn(i)}
    />
  {/each}

  <div class="strip" class:nobody class:awake={lights.has('strip')} bind:this={strip} role="toolbar" aria-label="Game controls">
    {#if !slim}
      <!-- The atlas device, faint and turning slowly behind the big button, and a bright arc that points at whoever's turn it is. -->
      <span class="backdrop" aria-hidden="true">
        <Device disc={false} turning />
        <svg class="turnmark" viewBox="-100 -100 200 200" style:rotate="{turned * 360}deg"><path d={arc(91, -28, 28)} /><circle r="4.6" cy="-91" /></svg>
      </span>
    {/if}
    <TapButton class="menu" aria-label="Menu" onTap={() => unfolded() && (menu = true)}><Menu /></TapButton>
    <TapButton class={['middle', { sideways }]} aria-label={nobody ? 'Who starts?' : `End turn ${table.turn}`} onTap={endTurn} style="--face: {facing}deg">
      <span class="label"><span class="meta"><span class="turn">Turn {table.turn}{#if SkyIcon}<SkyIcon />{/if}</span>{#if prefs.timer && !nobody}<span class="clock">{clockText(now - game.startedAt)}</span>{/if}</span><b>{nobody ? 'Who starts?' : 'End turn'}</b></span>
    </TapButton>
    {#if hint}<span class="hint" role="status">Tap whoever starts, on their tile.</span>{/if}
  </div>
</div>

{#if opened !== null && opened < count}
  <PlayerWindow {game} {running} index={opened} {places} warn={prefs.warnings} pictures={picturesOf(opened)} onClose={() => (opened = null)} />
{/if}

{#if menu}
  <TableMenu {game} {running} {places} onClose={() => (menu = false)} />
{/if}
