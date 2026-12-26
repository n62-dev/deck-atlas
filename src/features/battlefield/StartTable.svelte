<script lang="ts">
  import { ArrowRight, Dices, History } from '@lucide/svelte'
  import { onMount } from 'svelte'
  import { BONUSES, ordinal, turnPosition, type Balance } from '../../core/turn-order'
  import type { Seat, Setup } from './start'
  import { arrowSpot, gridArea, placesFor, rowsFor } from './table-layout'

  interface Props {
    setup: Setup
    /** What turn order balance gives each place in the turn order, or null if it is off for this table. */
    balance: Balance | null
    /** Two-Headed Giant: seats on the same long side are a team, which goes first together and has no direction. */
    teams: boolean
    /** Archenemy: whoever goes first is the archenemy; there is no direction either. */
    alone: boolean
    /** Emperor: the two emperors' seats, one of whom goes first; the teams take no turns together. */
    emperors: number[] | null
    nameOf: (player: string | null) => string
    /** The deck of a seat in words. */
    deckLine: (seat: Seat) => string
    /** The seat that lights up while the first player is being drawn. */
    lit: number | null
    /** Settings rolls who goes first, so "first?" is there to draw it with the light. */
    draws: boolean
    onSeat: (index: number) => void
    onSwap: (a: number, b: number) => void
    onDraw: () => void
    onReverse: () => void
  }

  const { setup, balance, teams, alone, emperors, nameOf, deckLine, lit, draws, onSeat, onSwap, onDraw, onReverse }: Props = $props()

  const count = $derived(setup.seats.length)
  const places = $derived(placesFor(count))
  /** Who is second, once the direction is known (rolled); else the table asks. */
  const second = $derived(setup.first === null || setup.direction === null || alone || emperors ? null : (setup.first + (setup.direction === 'clockwise' ? 1 : -1) + count) % count)

  /** Whether these two seats are on the same side of the table. */
  const mates = (a: number, b: number) => places[a].side === places[b].side

  let table: HTMLDivElement
  let drawTop = $state(0)
  let arrow = $state({ x: 0, y: 0, turn: 0 })

  /** The draw button sits in the middle of the table. The arrow lies between the first and the second player and points at the second. */
  function place() {
    const seat = (index: number) => table.querySelector<HTMLElement>(`[data-seat="${index}"]`)!
    if (count === 2) {
      const upper = table.querySelector<HTMLElement>('.top')!
      drawTop = upper.offsetTop + upper.offsetHeight + 3
      return
    }
    // In the middle of the table, also with a tile across the bottom (Norman, 2026-12-19).
    const top = table.offsetHeight / 2
    drawTop = top
    if (setup.first === null || second === null || count < 3 || teams) return

    // On the line between the two tiles, clear of every name, deck and "first?", as on the battlefield (arrowSpot; BACKLOG, 2026-12-19).
    const origin = table.getBoundingClientRect()
    const rect = (r: DOMRect) => ({ x: r.left - origin.left, y: r.top - origin.top, width: r.width, height: r.height })
    // A name's and a deck's own text, not their boxes, which reach across the tile.
    const text = (el: Element) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      return rect(range.getBoundingClientRect())
    }
    // Where the seats stand upright (200 %), their places in the turn order are near the line too.
    const words = table.offsetWidth > 250 ? '.name, .deck' : '.name, .deck, .pill'
    const clear = [...[...table.querySelectorAll(words)].map(text), ...[...table.querySelectorAll('.draw')].map(el => rect(el.getBoundingClientRect()))]
    const spot = arrowSpot(rect(seat(setup.first).getBoundingClientRect()), rect(seat(second).getBoundingClientRect()), { x: table.offsetWidth / 2, y: top }, clear)
    // A table too low for it above "first?", or names that fill their tiles (Chrome’s zoom at 200 %, et-37): in the free corner under Start game, beside the way back
    // (Norman, 2026-12-26; its middle 91 px below the table: the 8 px gap, the 54 px row, 4 px and half the arrow with 2 px).
    const covers = clear.some(r => spot.x + 23 > r.x && spot.x - 23 < r.x + r.width && spot.y + 23 > r.y && spot.y - 23 < r.y + r.height)
    arrow = spot.y < 23 || covers ? { ...spot, x: table.offsetWidth - 23, y: table.offsetHeight + 91 } : spot
  }
  onMount(() => {
    const watch = new ResizeObserver(place)
    watch.observe(table)
    return () => watch.disconnect()
  })
  $effect(() => {
    void [count, setup.first, setup.direction, teams]
    place()
  })

  // Drag a tile onto another to swap them.
  let drag: { el: HTMLElement; id: number; x: number; y: number; moving: boolean; over: HTMLElement | null } | null = null
  let justDragged = false

  function down(event: PointerEvent) {
    const el = (event.target as HTMLElement).closest<HTMLElement>('.seat')
    justDragged = false
    if (!el || drag || !event.isPrimary) return
    drag = { el, id: event.pointerId, x: event.clientX, y: event.clientY, moving: false, over: null }
  }
  function move(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.id) return
    const [dx, dy] = [event.clientX - drag.x, event.clientY - drag.y]
    if (!drag.moving && Math.hypot(dx, dy) < 12) return
    drag.moving = true
    drag.el.classList.add('dragging')
    drag.el.style.transform = `translate(${dx}px, ${dy}px) scale(.92)`
    const over = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('.seat') ?? null
    if (over !== drag.over) {
      drag.over?.classList.remove('target')
      over?.classList.add('target')
      drag.over = over
    }
  }
  function up(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.id) return
    const { el, over, moving } = drag
    drag = null
    el.classList.remove('dragging')
    el.style.transform = ''
    over?.classList.remove('target')
    if (!moving) return
    justDragged = true
    setTimeout(() => (justDragged = false), 50)
    if (over && over !== el && event.type === 'pointerup') onSwap(Number(el.dataset.seat), Number(over.dataset.seat))
  }
</script>

<svelte:window onpointermove={move} onpointerup={up} onpointercancel={up} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="board" class:dense={count >= 5} class:duel={count === 2} bind:this={table} style:grid-template-rows={rowsFor(count)} onpointerdown={down}>
  {#each setup.seats as seat, i (i)}
    {@const at = setup.first === null ? null : teams && !emperors ? (mates(i, setup.first) ? 0 : null) : setup.direction === null || alone || emperors ? (i === setup.first ? 0 : null) : turnPosition(i, setup.first, setup.direction, count)}
    <button
      type="button"
      class="seat {places[i].side}"
      class:lit={lit === i || (teams && !emperors && lit !== null && mates(i, lit))}
      data-seat={i}
      aria-label={seat.player ? `${nameOf(seat.player)}, ${seat.deck ? deckLine(seat) : 'no deck yet'}. Change` : `Seat ${i + 1}, empty. Choose a player`}
      style:grid-area={gridArea(places[i])}
      onclick={() => !justDragged && onSeat(i)}
    >
      <span class="face">
        {#if teams}<span class="small">{emperors?.includes(i) ? 'Emperor' : 'Team'} {places[i].side === 'left' ? 'A' : 'B'}</span>{/if}
        {#if seat.player}
          <span class="name">{nameOf(seat.player)}</span>
          <span class="deck">{seat.deck ? deckLine(seat) : 'Choose a deck'}</span>
          {#if seat.again && seat.deck}<span class="small again"><History size={13} aria-hidden="true" /><span class="sr-only">same as last game</span></span>{/if}
        {:else}
          <span class="add">+ Player</span>
        {/if}
        {#if at !== null}<span class="pill" class:later={at > 0} class:both={at > 0 && Boolean(balance?.[at])}>{alone ? 'Archenemy' : ordinal(at + 1)}{#if at > 0 && balance?.[at]}{` · ${BONUSES[balance[at]!].words}`}{/if}</span>{/if}
      </span>
    </button>
  {/each}

  {#if draws}<button type="button" class="draw" style:top="{drawTop}px" class:wide={alone} aria-label={alone ? 'Draw the archenemy' : 'Draw who goes first'} onclick={onDraw}><Dices size={20} />{alone ? 'archenemy?' : 'first?'}</button>{/if}
  {#if second !== null && count >= 3 && !teams}
    <button
      type="button"
      class="tap-area arrow"
      style:left="{arrow.x}px"
      style:top="{arrow.y}px"
      aria-label="{nameOf(setup.seats[second!].player) || `Seat ${second! + 1}`} is second. Tap to go the other way round."
      onclick={onReverse}
    >
      <ArrowRight style="transform: rotate({arrow.turn}rad)" />
    </button>
  {/if}
</div>
