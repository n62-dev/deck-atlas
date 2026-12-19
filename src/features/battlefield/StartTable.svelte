<script lang="ts">
  import { ArrowRight, Dices, History } from '@lucide/svelte'
  import { onMount } from 'svelte'
  import { BONUSES, ordinal, turnPosition, type Balance } from '../../core/turn-order'
  import type { Seat, Setup } from './start'
  import { gridArea, placesFor, rowsFor } from './table-layout'

  interface Props {
    setup: Setup
    /** What turn order balance gives each place in the turn order, or null if it is off for this table. */
    balance: Balance | null
    /** Two-Headed Giant: seats on the same long side are a team, which goes first together and has no direction. */
    teams: boolean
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

  const { setup, balance, teams, nameOf, deckLine, lit, draws, onSeat, onSwap, onDraw, onReverse }: Props = $props()

  const count = $derived(setup.seats.length)
  const places = $derived(placesFor(count))
  /** Who is second, once the direction is known (rolled); else the table asks. */
  const second = $derived(setup.first === null || setup.direction === null ? null : (setup.first + (setup.direction === 'clockwise' ? 1 : -1) + count) % count)

  /** Whether these two seats are on the same side of the table. */
  const mates = (a: number, b: number) => places[a].side === places[b].side

  let table: HTMLDivElement
  let drawTop = $state(0)
  let arrow = $state({ x: 0, y: 0, turn: 0 })

  /** The middle of the line where two tiles meet (a wide tile at the bottom meets a side tile only along part of its top). */
  function border(one: HTMLElement, two: HTMLElement) {
    const box = (tile: HTMLElement) => ({ l: tile.offsetLeft, t: tile.offsetTop, r: tile.offsetLeft + tile.offsetWidth, b: tile.offsetTop + tile.offsetHeight })
    const [p, q] = [box(one), box(two)]
    const across = (from: number, to: number, from2: number, to2: number) => ({ low: Math.max(from, from2), high: Math.min(to, to2) })
    const xs = across(p.l, p.r, q.l, q.r)
    const ys = across(p.t, p.b, q.t, q.b)
    if (xs.high > xs.low) return { x: (xs.low + xs.high) / 2, y: p.t < q.t ? (p.b + q.t) / 2 : (q.b + p.t) / 2 }
    if (ys.high > ys.low) return { x: p.l < q.l ? (p.r + q.l) / 2 : (q.r + p.l) / 2, y: (ys.low + ys.high) / 2 }
    return { x: (p.l + p.r + q.l + q.r) / 4, y: (p.t + p.b + q.t + q.b) / 4 }
  }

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

    const middle = (tile: HTMLElement) => ({ x: tile.offsetLeft + tile.offsetWidth / 2, y: tile.offsetTop + tile.offsetHeight / 2 })
    const [one, two] = [seat(setup.first), seat(second)]
    const [a, b] = [middle(one), middle(two)]
    let { x, y } = border(one, two)
    if (Math.hypot(x - table.offsetWidth / 2, y - top) < 56) y = top - 62
    // A table too low for it above "first?" (Chrome’s zoom at 200 %, et-37): at the right end of the row above, beside "40 life" (its
    // middle 33 px above the table: the 10 px gap and half the 46 px row).
    const [atX, atY] = y < 23 ? [table.offsetWidth - 23, -33] : [x, y]
    arrow = { x: atX, y: atY, turn: Math.atan2(b.y - a.y, b.x - a.x) }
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
    {@const at = setup.first === null ? null : teams ? (mates(i, setup.first) ? 0 : null) : setup.direction === null ? (i === setup.first ? 0 : null) : turnPosition(i, setup.first, setup.direction, count)}
    <button
      type="button"
      class="seat {places[i].side}"
      class:lit={lit === i || (teams && lit !== null && mates(i, lit))}
      data-seat={i}
      aria-label={seat.player ? `${nameOf(seat.player)}, ${seat.deck ? deckLine(seat) : 'no deck yet'}. Change` : `Seat ${i + 1}, empty. Choose a player`}
      style:grid-area={gridArea(places[i])}
      onclick={() => !justDragged && onSeat(i)}
    >
      <span class="face">
        {#if teams}<span class="small">Team {places[i].side === 'left' ? 'A' : 'B'}</span>{/if}
        {#if seat.player}
          <span class="name">{nameOf(seat.player)}</span>
          <span class="deck">{seat.deck ? deckLine(seat) : 'Choose a deck'}</span>
          {#if seat.again && seat.deck}<span class="small again"><History size={13} aria-hidden="true" /><span class="sr-only">same as last game</span></span>{/if}
        {:else}
          <span class="add">+ Player</span>
        {/if}
        {#if at !== null}<span class="pill" class:later={at > 0}>{ordinal(at + 1)}{#if at > 0 && balance?.[at]}{` · ${BONUSES[balance[at]!].words}`}{/if}</span>{/if}
      </span>
    </button>
  {/each}

  {#if draws}<button type="button" class="draw" style:top="{drawTop}px" aria-label="Draw who goes first" onclick={onDraw}><Dices size={20} />first?</button>{/if}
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
