import { firstNameOf } from '../../core/deck-names'
import { endedIn, isDraw, moveTypeOf, turnsWithin, wonBy, type Ending } from '../../core/ending'
import { GAME_TYPES, setupFor, type Choices, type GameType } from '../../core/game-types'
import { BONUSES, type Bonus } from '../../core/turn-order'
import { begin, canUndo, change, QUICK_TAPS, undo, type Running } from '../../core/running'
import { hasTeams, limitsReached, shownLife, teamOf } from '../../core/table'
import type { Change, Direction, Entry, KnockOutHow } from '../../core/timeline'
import { db } from '../../db/database'
import { saveGame } from '../../db/finish-game'
import { clearRunningGame, loadLastTable, loadRunningGame, saveLastTable, saveRunningGame, watchRunningGame, type LastTable, type SavedGame } from '../../db/running-game'
import { readCommanders, readNames, type SeatIds } from '../../db/seating'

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
  /** Chosen on the start screen, or null: then the table asks. */
  first: { seat: number; direction: Direction } | null
}

/** The game on the table: what the screens show and everything a player can do to it. The rules are in core/table.ts and core/running.ts. */
export class RunningGame {
  current = $state.raw<Running | null>(null)
  /** The mode of the game. */
  type: GameType = GAME_TYPES[0]
  /** Who sits where with which deck. */
  seats = $state.raw<SeatIds[]>([])
  planechase = $state(false)
  /** The names of the players, one per seat. They come from the database, so after a reload they are there a moment later. */
  names = $state.raw<string[]>([])
  /** The commanders of each seat's deck by full name, to tell partners apart and to look up their art. */
  commanderNames = $state.raw<string[][]>([])
  /** Whether the game can be shown: the names have been looked up. */
  ready = $state(false)
  /** The table of the latest game that started. */
  lastTable = $state.raw<LastTable | null>(null)
  /** When the game started. */
  startedAt = 0
  /** Set once the game is over, until Done saves it. "Back to game" clears it again. */
  ending = $state.raw<Ending | null>(null)
  /** Done is saving the game, or couldn't. */
  saving = $state(false)
  saveFailed = $state(false)
  /** The latest change in words, for screen readers. */
  announcement = $state('')
  /** The sum of quick taps still shown on a tile. */
  quick = $state.raw<{ seat: number; total: number } | null>(null)
  private quickTimer: ReturnType<typeof setTimeout> | undefined

  constructor() {
    this.lastTable = loadLastTable()
    const saved = loadRunningGame()
    if (saved) this.load(saved)
    else this.ready = true
    watchRunningGame(() => this.takeOver())
  }

  private load(saved: SavedGame): void {
    const sameSeats = JSON.stringify(saved.seats) === JSON.stringify(this.seats)
    this.current = saved.running
    this.type = saved.type
    this.seats = saved.seats
    this.planechase = saved.planechase
    this.startedAt = saved.startedAt
    this.ending = saved.ending
    if (sameSeats) return
    this.ready = false
    // Without the names the game still runs, with "Player 1" and so on.
    void Promise.all([readNames(db, saved.seats), readCommanders(db, saved.seats)]).then(
      ([names, commanders]) => {
        this.names = names.map((name, i) => name || `Player ${i + 1}`)
        this.commanderNames = commanders
      },
      () => {}
    ).finally(() => (this.ready = true))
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

  /** The seat, or with teams (Two-Headed Giant) its whole team: "Anna + Dov". */
  teamName(seat: number): string {
    const seats = this.current ? teamOf(this.current.table, seat) : [seat]
    return seats.map(mate => this.names[mate] ?? `Player ${mate + 1}`).join(' + ')
  }

  /** Two-Headed Giant: seats share a side. */
  get teams(): boolean {
    return this.current !== null && hasTeams(this.current.table)
  }

  /** Whose commander it is: the player, or with a partner the commander, by first name. */
  commanderLabel(from: number, commander: number): string {
    const owner = this.names[from] ?? `Player ${from + 1}`
    const name = this.commanderNames[from]?.[commander]
    return this.current?.table.seats[from]?.tax.length === 2 ? (name ? firstNameOf(name) : `${owner} ${commander + 1}`) : owner
  }

  get running(): boolean {
    return this.current !== null
  }

  get canUndo(): boolean {
    return this.current !== null && canUndo(this.current, this.startedAt)
  }

  save(): void {
    if (this.current) saveRunningGame({ type: this.type, running: this.current, seats: this.seats, planechase: this.planechase, startedAt: this.startedAt, ending: this.ending })
  }

  start({ seats, names, commanderNames, type, planechase, first, ...choices }: Start): void {
    this.lastTable = { seats, type, startingLife: choices.startingLife, planechase }
    saveLastTable(this.lastTable)
    this.type = type
    this.seats = seats
    this.names = names
    this.commanderNames = commanderNames
    this.planechase = planechase
    this.startedAt = Date.now()
    this.ending = null
    let running = begin(setupFor(type, choices))
    // Who goes first, and then who is second: the same two steps as at the table, so it doesn't ask again. Written at the start, Undo leaves them.
    if (first) {
      for (const direction of ['clockwise', first.direction] as const) {
        running = change(running, { kind: 'first', seat: first.seat, direction, at: this.startedAt })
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
    this.startedAt = Date.now()
    this.announcement = 'Game started over.'
    this.clearQuick()
  }

  /** Back to the start screen; nothing is saved. */
  discard(): void {
    clearRunningGame()
    this.drop()
  }

  private drop(): void {
    this.current = null
    this.ending = null
    this.announcement = ''
    this.clearQuick()
  }

  /** Someone won, or the table says the game is a draw. Seats, lowest first; several seats are a draw. */
  endGame(winners: number[]): void {
    this.over(winners, false)
  }

  private over(winners: number[], byTable: boolean): void {
    if (!this.current || this.ending) return
    this.saveFailed = false
    this.ending = {
      winners,
      byTable,
      endedAt: Date.now(),
      turns: endedIn(this.current, winners),
      move: '',
      moveType: byTable && !isDraw(this.current.table, winners) ? moveTypeOf(this.current) : null,
      note: '',
    }
    this.announcement = isDraw(this.current.table, winners) ? 'The game is a draw.' : `${this.teamName(winners[0])} ${this.teams ? 'win' : 'wins'}.`
  }

  /** On the end screen: someone who won becomes someone who didn't, and the other way round. There is always a winner left. */
  toggleWinner(seat: number): void {
    if (!this.ending) return
    const { winners } = this.ending
    // A team wins, draws and loses as one.
    const team = teamOf(this.current!.table, seat)
    const next = winners.includes(seat) ? winners.filter(other => !team.includes(other)) : [...winners, ...team].sort((a, b) => a - b)
    if (next.length > 0) this.ending = { ...this.ending, winners: next }
  }

  /** On the end screen: the winning move, its type, the description or the number of turns. */
  describeEnding(changes: Partial<Pick<Ending, 'move' | 'moveType' | 'note' | 'turns'>>): void {
    if (this.ending) this.ending = { ...this.ending, ...changes, turns: turnsWithin(changes.turns ?? this.ending.turns) }
  }

  /** Takes the ending back, and with it the change that caused it, if the table ended the game by itself. */
  backToGame(): void {
    const ending = this.ending
    if (!ending || this.saving) return
    this.ending = null
    this.saveFailed = false
    if (ending.byTable) this.undo()
  }

  /** Done: saves the game, which shares it, and goes back to the start screen. Tapped twice, it saves once. If it fails the game stays. */
  async finish(): Promise<void> {
    if (!this.current || !this.ending || this.saving) return
    this.saving = true
    this.saveFailed = false
    try {
      await saveGame(db, { type: this.type, running: this.current, seats: this.seats, planechase: this.planechase, startedAt: this.startedAt, ending: this.ending })
      this.discard()
    } catch (error) {
      console.error('The game could not be saved', error)
      this.saveFailed = true
    } finally {
      this.saving = false
    }
  }

  changeLife(seat: number, delta: number): void {
    const before = this.current && shownLife(this.current.table.seats[seat])
    if (!this.enter({ kind: 'life', seat, delta }) || !this.current || before === null) return
    const last = this.current.timeline.at(-1)
    if (last?.kind !== 'life') return
    this.quick = { seat, total: last.delta }
    clearTimeout(this.quickTimer)
    this.quickTimer = setTimeout(() => (this.quick = null), QUICK_TAPS)
    // What really changed, which near 0 can be less than what was asked; with Two-Headed Giant the team's life.
    const after = shownLife(this.current.table.seats[seat])
    this.announcement = `${this.teamName(seat)} ${after > before ? 'gained' : 'lost'} ${Math.abs(after - before)} life. ${after} life remaining.`
  }

  endTurn(): void {
    if (this.enter({ kind: 'next-turn' }) && this.current?.table.active !== null) {
      this.announcement = `${this.names[this.current!.table.active!]}'s turn.`
    }
  }

  chooseFirst(seat: number, direction: Direction = 'clockwise'): void {
    this.enter({ kind: 'first', seat, direction })
  }

  /** The scry is done, or the bonus mana used. */
  useBonus(seat: number, bonus: Bonus): void {
    const { entry, words } = BONUSES[bonus]
    if (entry && this.enter({ kind: entry, seat })) {
      this.announcement = `${this.names[seat]}: ${entry === 'scry' ? `${words} done` : 'bonus mana used'}.`
    }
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
  }

  /** Adds a change to the timeline. Returns whether it did anything: nothing goes below 0, and a counter can't be set to what it is. */
  enter(entry: Change): boolean {
    if (!this.current || this.ending) return false
    const next = change(this.current, { ...entry, at: Date.now() } as Entry)
    if (next === this.current) return false
    this.current = next
    const won = wonBy(next)
    if (won) this.over(won, true)
    return true
  }

  private clearQuick(): void {
    clearTimeout(this.quickTimer)
    this.quick = null
  }
}
