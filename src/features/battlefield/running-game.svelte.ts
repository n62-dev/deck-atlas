import { oneAgainstRest, setupFor, type Choices, type GameType } from '../../core/game-types'
import { begin, chosenFirst, startedOver } from '../../core/running'
import { schemesIn, startSchemes } from '../../core/scheme-deck'
import type { Direction } from '../../core/timeline'
import { db } from '../../db/database'
import { saveGame } from '../../db/finish-game'
import { keepData } from '../../db/keep-data'
import { loadLastTable, loadRunningGame, saveLastTable, watchRunningGame, type LastTable, type SavedGame } from '../../db/running-game'
import { readCommanders, readNames, type SeatIds } from '../../db/seating'
import { endRunningGame, keepRunningGame, takeNewerCopy } from '../../db/table-copy'
import { schemeCards } from '../../ui/schemes.svelte'
import { TableGame } from './table-game.svelte'

/** What the start screen hands over when the game starts: the mode and the choices for its rules (`setupFor`), and who sits where. */
export interface Start extends Choices {
  /** One per seat, clockwise. */
  seats: SeatIds[]
  /** Of the players in the seats. */
  names: string[]
  /** Per seat: the full names of those commanders. */
  commanderNames: string[][]
  type: GameType
  planechase: boolean
  /** With Planechase, the ids of the cards its deck is made of (none if this phone keeps no cards). */
  planeIds: string[]
  /** Chosen or rolled on the start screen (`firstAtStart`), or null: then the table asks; a null direction, and it asks who is second. */
  first: { seat: number; direction: Direction | null } | null
}

/**
 * The game from its start to Done: starting it, keeping it on this phone (also when the app is open twice) and saving it when it is over.
 * What happens at the table is in `TableGame` (table-game.svelte.ts).
 */
export class RunningGame extends TableGame {
  /** Whether the names have been looked up. */
  private named = $state(false)
  /** Whether the kept game is the newest one: its second copy has been looked at (db/table-copy.ts), or a new game started. Until then nothing is saved over either. */
  private checked = $state(false)
  /** Whether the game can be shown. */
  readonly ready = $derived(this.named && this.checked)
  /** The table of the latest game that started. */
  lastTable = $state.raw<LastTable | null>(null)

  constructor() {
    super()
    this.lastTable = loadLastTable()
    const saved = loadRunningGame()
    if (saved) this.load(saved)
    else this.named = true
    watchRunningGame(() => this.takeOver())
    void takeNewerCopy().then(newer => {
      if (newer && !this.checked) this.takeOver()
    }, () => {}).finally(() => (this.checked = true))
  }

  private load(saved: SavedGame): void {
    const sameSeats = JSON.stringify(saved.seats) === JSON.stringify(this.seats)
    this.current = saved.running
    this.type = saved.type
    this.seats = saved.seats
    this.planechase = saved.planechase
    this.planes = saved.planes
    this.schemes = saved.schemes
    this.startedAt = saved.startedAt
    this.ending = saved.ending
    if (sameSeats) return
    this.named = false
    // Without the names the game still runs, with "Player 1" and so on.
    void Promise.all([readNames(db, saved.seats), readCommanders(db, saved.seats)]).then(
      ([names, commanders]) => {
        this.names = names.map((name, i) => name || `Player ${i + 1}`)
        this.commanderNames = commanders
      },
      () => {}
    ).finally(() => (this.named = true))
  }

  /**
   * The app is open twice on this phone, and the other window changed the running game: take it over as it is there, or let it go once it
   * was saved or discarded there, so a game is saved once and neither window undoes the other's changes.
   */
  private takeOver(): void {
    const saved = loadRunningGame()
    if (saved) this.load(saved)
    else this.drop()
    this.lastTable = loadLastTable()
  }

  save(): void {
    if (this.current && this.checked) void keepRunningGame({ type: this.type, running: this.current, seats: this.seats, planechase: this.planechase, planes: this.planes, schemes: this.schemes, startedAt: this.startedAt, ending: this.ending })
  }

  start({ seats, names, commanderNames, type, planechase, planeIds, first, ...choices }: Start): void {
    this.lastTable = { seats, type, startingLife: choices.startingLife, planechase }
    saveLastTable(this.lastTable)
    this.checked = true
    this.type = type
    this.seats = seats
    this.names = names
    this.commanderNames = commanderNames
    this.planechase = planechase
    this.startPlanes(planeIds)
    this.schemes = oneAgainstRest(type) ? startSchemes(schemeCards.ids) : null
    this.startedAt = Date.now()
    this.ending = null
    this.typed = null
    const running = begin(setupFor(type, choices))
    this.current = first ? chosenFirst(running, first.seat, first.direction, this.startedAt) : running
    this.announcement = ''
    this.clearQuick()
  }

  /** The same players again, with nothing counted; whoever went first starts again, the same way round. */
  startOver(): void {
    if (!this.current) return
    this.startedAt = Date.now()
    this.current = startedOver(this.current, this.startedAt)
    // The same cards, shuffled anew.
    if (this.planes) this.startPlanes(this.planes.order)
    if (this.schemes) this.schemes = startSchemes(schemesIn(this.schemes))
    this.typed = null
    this.announcement = 'Game started over.'
    this.clearQuick()
  }

  /** Back to the start screen; nothing is saved. */
  discard(): void {
    void endRunningGame()
    this.drop()
  }

  private drop(): void {
    this.current = null
    this.planes = null
    this.schemes = null
    this.ending = null
    this.typed = null
    this.announcement = ''
    this.clearQuick()
  }

  /** Done: saves the game, which shares it, and goes back to the start screen. Tapped twice, it saves once. If it fails the game stays. */
  async finish(): Promise<void> {
    if (!this.current || !this.ending || this.saving) return
    this.saving = true
    this.saveFailed = false
    try {
      await saveGame(db, { type: this.type, running: this.current, seats: this.seats, planechase: this.planechase, startedAt: this.startedAt, ending: this.ending })
      void keepData()
      this.discard()
    } catch (error) {
      console.error('The game could not be saved', error)
      this.saveFailed = true
    } finally {
      this.saving = false
    }
  }
}
