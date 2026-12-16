<script lang="ts">
  import { Menu } from '@lucide/svelte'
  import { onMount } from 'svelte'
  import type { Preferences } from '../../core/preferences'
  import type { Running } from '../../core/running'
  import { bonusesLeft, isActive } from '../../core/table'
  import { clockText } from './clock'
  import { ICONS } from './icons'
  import PlayerWindow from './PlayerWindow.svelte'
  import type { RunningGame } from './running-game.svelte'
  import SlimDevice from './SlimDevice.svelte'
  import { columnEnd, FACING, gridArea, placesFor, rowsFor, slimDevice, underStrip } from './table-layout'
  import TableMenu from './TableMenu.svelte'
  import './table.css'
  import './slim-table.css'
  import TapButton from './TapButton.svelte'
  import Tile from './Tile.svelte'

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

  let hint = $state(false)
  let hintTimer: ReturnType<typeof setTimeout>
  function endTurn() {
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

  // The light of the big button falls into the corner of the tile whose turn it is.
  let element: HTMLDivElement
  let strip: HTMLDivElement
  function aim() {
    const middle = strip.querySelector('.middle')!.getBoundingClientRect()
    const [mx, my] = [middle.x + middle.width / 2, middle.y + middle.height / 2]
    element.querySelectorAll<HTMLElement>('.seat').forEach(tile => {
      const box = tile.getBoundingClientRect()
      tile.style.setProperty('--lx', `${((mx - box.x) / box.width) * 100}%`)
      tile.style.setProperty('--ly', `${((my - box.y) / box.height) * 100}%`)
    })
  }
  onMount(aim)
  $effect(() => {
    count
    aim()
  })
</script>

<svelte:window onresize={aim} />

<div class="table" class:duel={count === 2} class:deep={count === 5} class:slim class:partners bind:this={element} style:grid-template-rows={rowsFor(count)}>
  {#if slim}
    {#each table.seats as seat, i (i)}
      <div class="tile-back" class:is-out={seat.out !== null} style:grid-area={gridArea(places[i])}></div>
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
      graveSeed={game.startedAt}
      onLife={delta => game.changeLife(i, delta)}
      onOpen={() => (opened = i)}
      onBonus={bonus => game.useBonus(i, bonus)}
      onChoose={() => choose(i)}
      onOut={() => game.knockOutAtLimit(i)}
      onStillIn={() => game.stillIn(i)}
      onBackIn={() => game.backIn(i)}
    />
  {/each}

  <div class="strip" class:nobody bind:this={strip} role="toolbar" aria-label="Game controls">
    <TapButton class="menu" aria-label="Menu" onTap={() => (menu = true)}><Menu /></TapButton>
    <TapButton class={['middle', { sideways }]} aria-label={nobody ? 'Who starts?' : `End turn ${table.turn}`} onTap={endTurn} style="--face: {facing}deg">
      <span class="label"><span class="meta"><span class="turn">Turn {table.turn}{#if SkyIcon}<SkyIcon />{/if}</span>{#if prefs.timer && !nobody}<span class="clock">{clockText(now - game.startedAt)}</span>{/if}</span><b>{nobody ? 'Who starts?' : 'End turn'}</b></span>
    </TapButton>
    {#if hint}<span class="hint" role="status">Tap whoever starts, on their tile.</span>{/if}
  </div>
</div>

{#if opened !== null && opened < count}
  <PlayerWindow {game} {running} index={opened} {places} warn={prefs.warnings} onClose={() => (opened = null)} />
{/if}

{#if menu}
  <TableMenu {game} {running} {places} onClose={() => (menu = false)} />
{/if}
