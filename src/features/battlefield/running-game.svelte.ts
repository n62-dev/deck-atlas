import { begin, change, isChoosingSecond, QUICK_TAPS, undo, type Running } from '../../core/running'
import { limitsReached, shownLife } from '../../core/table'
import type { Change, Direction, Entry, KnockOutHow } from '../../core/timeline'
import { db } from '../../db/database'
import { clearRunningGame, loadLastTable, loadRunningGame, saveLastTable, saveRunningGame, type LastTable } from '../../db/running-game'
import { readCommanders, readNames, type SeatIds } from '../../db/seating'
import { requestHaptic } from './feedback'

/** What the start screen hands over when the game starts. */
export interface Start {
  /** One per seat, clockwise. */
  seats: SeatIds[]
  /** Of the players in the seats. */
  names: string[]
  /** Per seat: 1 commander, or 2. */
  commanders: number[]
  /** Per seat: the names of those commanders. */
  commanderNames: string[][]
  startingLife: number
  planechase: boolean
  /** Chosen on the start screen, or null: then the table asks. */
  first: { seat: number; direction: Direction } | null
}

/** The game on the table: what the screens show and everything a player can do to it. The rules are in core/table.ts and core/running.ts. */
export class RunningGame {
  current = $state.raw<Running | null>(null)
  /** Who sits where with which deck. */
  seats = $state.raw<SeatIds[]>([])
  planechase = $state(false)
  /** The names of the players, one per seat. They come from the database, so after a reload they are there a moment later. */
  names = $state.raw<string[]>([])
  /** The commanders of each seat's deck by name, to tell partners apart. */
  commanderNames = $state.raw<string[][]>([])
  /** Whether the game can be shown: the names have been looked up. */
  ready = $state(false)
  /** The table of the latest game that started. */
  lastTable = $state.raw<LastTable | null>(null)
  /** The latest change in words, for screen readers. */
  announcement = $state('')
  /** The sum of quick taps still shown on a tile. */
  quick = $state.raw<{ seat: number; total: number } | null>(null)
  private quickTimer: ReturnType<typeof setTimeout> | undefined

  constructor() {
    this.lastTable = loadLastTable()
    const saved = loadRunningGame()
    if (!saved) {
      this.ready = true
      return
    }
    this.current = saved.running
    this.seats = saved.seats
    this.planechase = saved.planechase
    // Without the names the game still runs, with "Player 1" and so on.
    void Promise.all([readNames(db, saved.seats), readCommanders(db, saved.seats)]).then(
      ([names, commanders]) => {
        this.names = names.map((name, i) => name || `Player ${i + 1}`)
        this.commanderNames = commanders
      },
      () => {}
    ).finally(() => (this.ready = true))
  }

  get running(): boolean {
    return this.current !== null
  }

  get canUndo(): boolean {
    return (this.current?.timeline.length ?? 0) > 0
  }

  /** The table asks who is second, now that the first player was chosen. */
  get choosingSecond(): boolean {
    return this.current !== null && isChoosingSecond(this.current)
  }

  save(): void {
    if (this.current) saveRunningGame({ running: this.current, seats: this.seats, planechase: this.planechase })
  }

  start({ seats, names, commanders, commanderNames, startingLife, planechase, first }: Start): void {
    this.lastTable = { seats, startingLife, planechase }
    saveLastTable(this.lastTable)
    this.seats = seats
    this.names = names
    this.commanderNames = commanderNames
    this.planechase = planechase
    let running = begin({ startingLife, commanders })
    // Who goes first, and then who is second: the same two steps as at the table, so it doesn't ask again.
    if (first) {
      for (const direction of ['clockwise', first.direction] as const) {
        running = change(running, { kind: 'first', seat: first.seat, direction, at: Date.now() })
      }
    }
    this.current = running
    this.announcement = ''
    this.clearQuick()
  }

  /** The same players again, with nothing counted. */
  startOver(): void {
    if (!this.current) return
    this.current = begin(this.current.setup)
    this.announcement = 'Game started over.'
    this.clearQuick()
    requestHaptic(16)
  }

  /** Back to the start screen; nothing is saved. */
  discard(): void {
    clearRunningGame()
    this.current = null
    this.announcement = ''
    this.clearQuick()
  }

  changeLife(seat: number, delta: number): void {
    if (!this.enter({ kind: 'life', seat, delta }) || !this.current) return
    const last = this.current.timeline.at(-1)
    if (last?.kind !== 'life') return
    this.quick = { seat, total: last.delta }
    clearTimeout(this.quickTimer)
    this.quickTimer = setTimeout(() => (this.quick = null), QUICK_TAPS)
    const gained = last.delta > 0
    this.announcement = `${this.names[seat]} ${gained ? 'gained' : 'lost'} ${Math.abs(delta)} life. ${shownLife(this.current.table.seats[seat])} life remaining.`
  }

  endTurn(): void {
    if (this.enter({ kind: 'next-turn' }) && this.current?.table.active !== null) {
      this.announcement = `${this.names[this.current!.table.active!]}'s turn.`
    }
  }

  chooseFirst(seat: number, direction: Direction = 'clockwise'): void {
    this.enter({ kind: 'first', seat, direction })
  }

  knockOut(seat: number, how: KnockOutHow): void {
    this.enter({ kind: 'knock-out', seat, how })
  }

  /** "Out" in answer to "Out?": out because of the limit that was reached. */
  knockOutAtLimit(seat: number): void {
    const how = this.current && limitsReached(this.current.table.seats[seat])[0]
    if (how) this.knockOut(seat, how)
  }

  stillIn(seat: number): void {
    this.enter({ kind: 'still-in', seat })
  }

  backIn(seat: number): void {
    this.enter({ kind: 'back-in', seat })
  }

  undo(): void {
    if (!this.current || !this.canUndo) return
    this.current = undo(this.current)
    this.clearQuick()
    this.announcement = 'Undid the latest change.'
    requestHaptic()
  }

  /** Adds a change to the timeline. Returns whether it did anything: nothing goes below 0, and a counter can't be set to what it is. */
  enter(entry: Change): boolean {
    if (!this.current) return false
    const next = change(this.current, { ...entry, at: Date.now() } as Entry)
    if (next === this.current) return false
    this.current = next
    requestHaptic()
    return true
  }

  private clearQuick(): void {
    clearTimeout(this.quickTimer)
    this.quick = null
  }
}
