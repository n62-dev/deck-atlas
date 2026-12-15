import { begin, change, isChoosingSecond, QUICK_TAPS, undo, type Running } from '../../core/running'
import { limitsReached, shownLife } from '../../core/table'
import type { Direction, Entry, KnockOutHow } from '../../core/timeline'
import type { PlayerConfig } from '../../core/types'
import { clearRunningGame, loadRunningGame, saveRunningGame } from '../../db/running-game'
import { loadSavedPod, saveSavedPod, type SavedPod } from '../../db/storage'
import { requestHaptic } from './feedback'

/** What a screen asks for; the time is added here. */
type Change = Entry extends infer E ? (E extends Entry ? Omit<E, 'at'> : never) : never

/** The game on the table: what the screens show and everything a player can do to it. The rules are in core/table.ts and core/running.ts. */
export class RunningGame {
  current = $state.raw<Running | null>(null)
  /** One per seat, until step 5c brings players and decks from the database. */
  names = $state.raw<string[]>([])
  lastPod = $state<SavedPod | null>(null)
  /** The latest change in words, for screen readers. */
  announcement = $state('')
  /** The sum of quick taps still shown on a tile. */
  quick = $state.raw<{ seat: number; total: number } | null>(null)
  private quickTimer: ReturnType<typeof setTimeout> | undefined

  constructor() {
    this.lastPod = loadSavedPod()
    const saved = loadRunningGame()
    if (saved) {
      this.current = saved.running
      this.names = saved.names
    }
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
    if (this.current) saveRunningGame({ running: this.current, names: this.names })
  }

  start(configs: PlayerConfig[], startingLife: number): void {
    this.lastPod = { players: configs.map(config => ({ ...config, commanders: config.commanders.map(card => ({ ...card })) })), startingLife }
    saveSavedPod(this.lastPod)
    this.names = configs.map((config, i) => config.name || `Player ${i + 1}`)
    this.current = begin({ startingLife, commanders: configs.map(config => Math.max(1, config.commanders.length)) })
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
    if (!this.do({ kind: 'life', seat, delta }) || !this.current) return
    const last = this.current.timeline.at(-1)
    if (last?.kind !== 'life') return
    this.quick = { seat, total: last.delta }
    clearTimeout(this.quickTimer)
    this.quickTimer = setTimeout(() => (this.quick = null), QUICK_TAPS)
    const gained = last.delta > 0
    this.announcement = `${this.names[seat]} ${gained ? 'gained' : 'lost'} ${Math.abs(delta)} life. ${shownLife(this.current.table.seats[seat])} life remaining.`
  }

  endTurn(): void {
    if (this.do({ kind: 'next-turn' }) && this.current?.table.active !== null) {
      this.announcement = `${this.names[this.current!.table.active!]}'s turn.`
    }
  }

  chooseFirst(seat: number, direction: Direction = 'clockwise'): void {
    this.do({ kind: 'first', seat, direction })
  }

  knockOut(seat: number, how: KnockOutHow): void {
    this.do({ kind: 'knock-out', seat, how })
  }

  /** "Out" in answer to "Out?": out because of the limit that was reached. */
  knockOutAtLimit(seat: number): void {
    const how = this.current && limitsReached(this.current.table.seats[seat])[0]
    if (how) this.knockOut(seat, how)
  }

  stillIn(seat: number): void {
    this.do({ kind: 'still-in', seat })
  }

  backIn(seat: number): void {
    this.do({ kind: 'back-in', seat })
  }

  undo(): void {
    if (!this.current || !this.canUndo) return
    this.current = undo(this.current)
    this.clearQuick()
    this.announcement = 'Undid the latest change.'
    requestHaptic()
  }

  /** Whether the change did anything. */
  private do(entry: Change): boolean {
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
