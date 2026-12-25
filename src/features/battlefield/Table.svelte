<script lang="ts">
  import { Dice5, Menu } from '@lucide/svelte'
  import { flushSync, onDestroy, onMount, untrack } from 'svelte'
  import { amoledMode, showsArt, type Preferences } from '../../core/preferences'
  import { arrowedSecond, pickingOf, secondChoices, type Running } from '../../core/running'
  import { lookUpArt, type CardArt } from '../../ui/card-art'
  import { planeCards } from '../../ui/planes.svelte'
  import Orb from '../../ui/Orb.svelte'
  import { hasTeams, isActive } from '../../core/table'
  import { bonusesLeft } from '../../core/turn-order'
  import { warningsOf } from '../../core/warnings'
  import Art from './Art.svelte'
  import Clock from './Clock.svelte'
  import { ICONS } from './icons'
  import { Lights } from './lights.svelte'
  import PingWindow from './PingWindow.svelte'
  import PlanechaseWindow from './PlanechaseWindow.svelte'
  import PlayerWindow from './PlayerWindow.svelte'
  import type { RunningGame } from './running-game.svelte'
  import { columnEnd, FACING, placesFor, rowsFor, slimDevice, underStrip } from './table-layout'
  import { joins, MARK, orbSlots, orbTurns, roundMark, shortWay, slimMark, spanOf, type Box } from './table-orbs'
  import TableMenu from './TableMenu.svelte'
  import './table.css'
  import './slim-table.css'
  import './sideways-table.css'
  import TapButton from './TapButton.svelte'
  import Tile from './Tile.svelte'
  import TurnArrow from './TurnArrow.svelte'
  import './amoled.css'
  import { place, STEP_SECONDS } from './wander'

  const { game, running, prefs }: { game: RunningGame; running: Running; prefs: Preferences } = $props()

  const table = $derived(running.table)
  const count = $derived(table.seats.length)
  const places = $derived(placesFor(count))
  const slim = $derived(slimDevice(count))
  /** The table asks who goes first, then who is second (if the direction isn't rolled); End turn waits for both. */
  const picking = $derived(pickingOf(running))
  /** Whoever may be tapped now: everyone to go first, then the two beside the first to be second. */
  const seconds = $derived(secondChoices(running))
  const arrowTo = $derived(arrowedSecond(running))
  const pickWords = $derived(picking === 'first' ? 'Pick first player' : picking === 'second' ? 'Pick second player' : null)
  const partners = $derived(table.seats.some(seat => seat.tax.length === 2))
  const facing = $derived(table.active === null || picking ? 0 : FACING[places[table.active].side])
  const sideways = $derived(Math.abs(facing) === 90)

  let menu = $state(false)
  let planesOpen = $state(false)
  /** The ping orb was held: the window for the amount and drain is open. */
  let pinging = $state(false)
  /** O3: the current plane's name under End turn, facing the active player. */
  const plane = $derived(game.planes ? planeCards.byId[game.planes.order[0]]?.name : undefined)
  function openPlanes() {
    if (!game.planechase) return say('Planechase is off')
    game.openPlanes(planeCards.deck(prefs.planeSets).map(card => card.id))
    planesOpen = true
  }
  /** The seat whose player window is open, and whether it opened at its Actions. */
  let opened = $state<{ seat: number; actions: boolean } | null>(null)
  const SkyIcon = $derived(table.sky ? ICONS[table.sky] : null)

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
  const lifted = (event: PointerEvent) => fingers.delete(event.pointerId) && fingers.size === 0 && (picked = false)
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

  /** A short line under the big button. */
  let hint = $state('')
  let hintTimer: ReturnType<typeof setTimeout>
  function say(words: string) {
    hint = words
    clearTimeout(hintTimer)
    hintTimer = setTimeout(() => (hint = ''), 2600)
  }
  function endTurn() {
    lights.light('strip')
    if (!picked && !picking) game.endTurn() // While picking, the orb says what to do and a tap does nothing (Norman, 2026-12-19).
  }

  // Several fingers at once pick one player: after a pick, taps do nothing until every finger is off the table (`fingers`, `lifted`).
  let picked = false
  function choose(seat: number) {
    if (picked) return
    if (fingers.size > 0) picked = true
    if (picking === 'first') game.pickFirst(seat, prefs.rollTurnDirection)
    else if (picking === 'second') game.pickSecond(seat)
  }

  // The four small orbs round the big button, joined to it (table-orbs.ts); it measures the button, as its size follows the screen.
  let button = $state({ size: 0, long: 0, width: Infinity })
  const slots = $derived(orbSlots(count, button.size, button.long, button.width))
  const bars = $derived(joins(slots, slim ? button.long : 0))
  const turns = $derived(orbTurns(count))
  /** The four orbs, which spin to a new angle when tapped (et-43). */
  const orbs: (Orb | undefined)[] = []
  /** How far the orbs on the line through the button's top and bottom reach along the top edge of the tiles beside it (names keep clear). */
  const reach = $derived(slim ? 0 : Math.max(0, ...slots.filter(([x]) => x === 0).map(([, y]) => Math.abs(y) + 22 - 2.5)))
  const at = (i: number) => `--ox: ${slots[i][0]}px; --oy: ${slots[i][1]}px`
  // The mark for whose turn it is lies on the grey ring round the button: on the round one an arc over the angles the tile takes from its
  // middle (spanOf), which turns there; on the slim bar the piece of the ring that lies against the tile, from gap line to gap line, which
  // jumps to the seat (slimMark: every tile, by the index of the tiles, and which are whose turn it is).
  let span = $state<[number, number]>([-28, 28])
  let ring = $state<{ tiles: Box[]; turn: boolean[] }>({ tiles: [], turn: [] })
  const mark = $derived(
    slim ? (table.active === null || picking ? '' : slimMark(button.size, button.long, ring.tiles, ring.turn)) : roundMark(button.size, span[1] - span[0]),
  )

  // The light of the big button falls into the corner of the tile whose turn it is, and the mark on its ring points there.
  let element: HTMLDivElement
  let strip: HTMLDivElement
  /** Where the arc points, in times round from the top. It counts on over the top, so that it always turns the short way. */
  let turned = $state(0)
  let pointed = false
  /** A tile's box seen from the button's middle, with half the gap of 5 px round it (table.css). */
  function around(box: DOMRect, mx: number, my: number): Box {
    return { x: box.x - 2.5 - mx, y: box.y - 2.5 - my, width: box.width + 5, height: box.height + 5 }
  }
  function aim() {
    const big = strip.querySelector<HTMLElement>('.middle')!
    button = { size: big.offsetWidth, long: big.offsetHeight, width: element.clientWidth }
    const middle = big.getBoundingClientRect()
    const [mx, my] = [middle.x + middle.width / 2, middle.y + middle.height / 2]
    const lit: DOMRect[] = []
    const tiles: Box[] = []
    const turn: boolean[] = []
    element.querySelectorAll<HTMLElement>('.seat').forEach(tile => {
      const box = tile.getBoundingClientRect()
      tile.style.setProperty('--lx', `${((mx - box.x) / box.width) * 100}%`)
      tile.style.setProperty('--ly', `${((my - box.y) / box.height) * 100}%`)
      if (tile.classList.contains('turn')) lit.push(box)
      tiles.push(around(box, mx, my))
      turn.push(tile.classList.contains('turn'))
    })
    if (lit.length === 0) return
    span = spanOf(lit.map(box => around(box, mx, my)))
    if (slim) {
      ring = { tiles, turn }
      return
    }
    const to = (span[0] + span[1]) / 720
    turned = pointed ? shortWay(turned, to) : to
    pointed = true
  }
  onMount(aim)
  $effect(() => {
    count
    table.active
    picking
    untrack(aim)
  })
</script>

<svelte:window
  onresize={() => {
    aim()
    // The orbs move with the button's new size before what wanders keeps clear of them.
    flushSync()
    wander()
  }}
  onpointerup={lifted}
  onpointercancel={lifted}
  onblur={() => (fingers.clear(), (picked = false))}
  ononline={() => online++}
/>

<div class="table" class:duel={count === 2} class:deep={count === 5} class:slim class:partners class:teams={hasTeams(table)} class:turn-border={prefs.turnBorder} bind:this={element} style:grid-template-rows={rowsFor(count)} style:--reach="{reach}px" onpointerdowncapture={touched}>
  {#each table.seats as _, i (i)}
    <Tile
      index={i}
      {places}
      names={game.names}
      seats={table.seats}
      markers={table.markers}
      active={!picking && isActive(table, i)}
      sides={table.sides}
      pick={picking && (picking === 'first' || seconds.has(i) ? 'offer' : 'wait')}
      bonuses={bonusesLeft(table, i)}
      quick={game.quick[i] ?? null}
      under={underStrip(places, i)}
      columnEnd={columnEnd(places, i)}
      warn={prefs.warnings}
      awake={lights.has(`seat ${i}`)}
      fresh={lights.has(`fresh ${i}`)}
      epitaph={game.epitaph(i)}
      pictures={picturesOf(i)}
      onLife={delta => game.changeLife(i, delta)}
      onOpen={actions => (opened = { seat: i, actions })}
      onBonus={bonus => game.useBonus(i, bonus)}
      onChoose={() => choose(i)}
      onOut={() => game.knockOutAtLimit(i)}
      onStillIn={() => game.stillIn(i)}
      onBackIn={() => game.backIn(i)}
    />
  {/each}

  <!-- The big button that ends the turn, with a grey ring, and the four small orbs round it, joined to it by short bars. -->
  <div class="strip" class:nobody={picking !== null} class:awake={lights.has('strip')} bind:this={strip} role="toolbar" aria-label="Game controls">
    <svg class="joins" aria-hidden="true">
      {#each bars as [x1, y1, x2, y2], i (i)}<line {x1} {y1} {x2} {y2} />{/each}
    </svg>
    <TapButton once={!picking} class={['middle', { sideways }]} aria-label={pickWords ?? `End turn ${table.turn}`} onTap={endTurn} style="--face: {facing}deg">
      {#if SkyIcon}<SkyIcon class="sky" aria-hidden="true" />{/if}
      <span class="label"><span class="meta"><span class="turn">Turn {table.turn}{#if SkyIcon}<SkyIcon />{/if}</span>{#if prefs.timer && !picking}<Clock startedAt={game.startedAt} />{/if}</span><b>{pickWords ?? 'End turn'}</b>{#if plane && !picking}<span class="plane">{plane}</span>{/if}</span>
    </TapButton>
    <svg class="turnmark" aria-hidden="true" style:stroke-width="{MARK}px" style:rotate={slim ? null : `${turned * 360}deg`}><path d={mark} /></svg>
    <TapButton class="tap-area torb" aria-label="Menu" style={at(0)} onTap={() => (orbs[0]?.spin(), unfolded() && (menu = true))}>
      <Orb ring={88} groove={96} stud={8} anticlockwise={turns[0]} still bind:this={orbs[0]}><Menu /></Orb>
    </TapButton>
    <!-- Planechase is set on the start screen for the whole game; dimmed without it. -->
    <TapButton class={['tap-area torb', { later: !game.planechase }]} aria-label="Planechase" style={at(1)} onTap={() => (orbs[1]?.spin(), unfolded() && openPlanes())}>
      <Orb ring={88} groove={96} stud={8} anticlockwise={turns[1]} still bind:this={orbs[1]}><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" /><path d="M17 9.5c3 .3 4.8 1.2 4.8 2.5 0 2-4.4 3.5-9.8 3.5S2.2 14 2.2 12c0-1.3 1.8-2.2 4.8-2.5" /></svg></Orb>
    </TapButton>
    <TapButton class="tap-area torb later" aria-label="Dice" style={at(2)} onTap={() => (orbs[2]?.spin(), unfolded() && say('Dice: later'))}>
      <Orb ring={88} groove={96} stud={8} anticlockwise={turns[2]} still bind:this={orbs[2]}><Dice5 /></Orb>
    </TapButton>
    <!-- A tap: whoever's turn it is pings every opponent for 1. -->
    <TapButton class={['tap-area torb', { later: picking }]} aria-label="Ping" style={at(3)} onTap={() => (orbs[3]?.spin(), unfolded() && !picking && game.ping(table.active!))} onHold={() => unfolded() && !picking && (pinging = true)}>
      <Orb ring={88} groove={96} stud={8} anticlockwise={turns[3]} still bind:this={orbs[3]}><ICONS.ping /></Orb>
    </TapButton>
    {#if hint}<span class="hint" role="status">{hint}</span>{/if}
  </div>

  {#if arrowTo !== null}<TurnArrow first={table.first!} second={arrowTo} />{/if}
</div>

{#if opened && opened.seat < count}
  <PlayerWindow {game} {running} index={opened.seat} actions={opened.actions} {places} warn={prefs.warnings} pictures={picturesOf(opened.seat)} onClose={() => (opened = null)} />
{/if}

{#if planesOpen && game.planes}
  <PlanechaseWindow {game} deck={game.planes} {running} {places} {amoled} onClose={() => (planesOpen = false)} />
{/if}

{#if pinging && table.active !== null}
  <PingWindow {game} {table} index={table.active} {places} onClose={() => (pinging = false)} />
{/if}

{#if menu}
  <TableMenu {game} {running} {places} onClose={() => (menu = false)} />
{/if}
