import { firstNameOf } from '../../core/deck-names'
import { endedIn, isDraw, moveTypeOf, turnsWithin, wonBy, type Ending } from '../../core/ending'
import { GAME_TYPES, type GameType } from '../../core/game-types'
import { lastHits } from '../../core/last-hits'
import { outLife } from '../../core/out-life'
import { back, planeswalk, roll, startDeck, turnKey, withCounters, type PlanarDeck } from '../../core/planar-deck'
import { ping } from '../../core/ping'
import { BONUSES, type Bonus } from '../../core/turn-order'
import { canUndo, change, changeStart, chosenFirst, pickingOf, QUICK_TAPS, secondChoices, undo, type Running } from '../../core/running'
import { askedLimit, hasTeams, sameSide, shownLife, teamOf } from '../../core/table'
import type { Change, Entry, KnockOutHow } from '../../core/timeline'
import type { SeatIds } from '../../db/seating'
import { planeCards } from '../../ui/planes.svelte'
import { lifeText, outWords } from './changes'
import { lineFor, type Epitaph } from './gravestone'
import { drawDirection } from './start'

/**
 * The game on the table: what the screens show and everything a player can do to it, up to its ending. The rules are in core/table.ts and
 * core/running.ts. Starting the game, keeping it on this phone and saving it with Done are in `RunningGame` (running-game.svelte.ts).
 */
export class TableGame {
  current = $state.raw<Running | null>(null)
  /** The mode of the game. */
  type: GameType = GAME_TYPES[0]
  /** Who sits where with which deck. */
  seats = $state.raw<SeatIds[]>([])
  planechase = $state(false)
  /** With Planechase, the table's planar deck and its die (core/planar-deck.ts); kept with the running game, not with the finished one. */
  planes = $state.raw<PlanarDeck | null>(null)
  /** The names of the players, one per seat. They come from the database, so after a reload they are there a moment later. */
  names = $state.raw<string[]>([])
  /** The commanders of each seat's deck by full name, to tell partners apart and to look up their art. */
  commanderNames = $state.raw<string[][]>([])
  /** When the game started. */
  startedAt = 0
  /** Set once the game is over, until Done saves it. "Back to game" clears it again. */
  ending = $state.raw<Ending | null>(null)
  /** What was typed on the end screen before "Back to game", for when the game ends again. A new game and Start over clear it. */
  protected typed: Pick<Ending, 'move' | 'moveType' | 'note'> | null = null
  /** Done is saving the game, or couldn't. */
  saving = $state(false)
  saveFailed = $state(false)
  /** The latest change in words, for screen readers. */
  announcement = $state('')
  /** The sums of quick taps or pings still shown on the tiles, by seat. */
  quick = $state.raw<Record<number, number>>({})
  private quickTimer: ReturnType<typeof setTimeout> | undefined

  /** The seat, or with teams (Two-Headed Giant) its whole team: "Anna + Dov". */
  teamName(seat: number): string {
    const seats = this.current ? teamOf(this.current.table, seat) : [seat]
    return seats.map(mate => this.names[mate] ?? `Player ${mate + 1}`).join(' + ')
  }

  /** Two-Headed Giant: seats share a side. */
  get teams(): boolean {
    return this.current !== null && hasTeams(this.current.table)
  }

  /** The gravestone of a player who is out: how they went, and its line, the same one for the whole game (its start picks it). Empty while they are in. */
  epitaph(seat: number): Epitaph {
    const out = this.current?.table.seats[seat]?.out
    if (!this.current || !out) return { how: '', line: '' }
    const { timeline, table } = this.current
    const last = timeline.findLastIndex(entry => entry.kind === 'knock-out' && sameSide(table, entry.seat, seat))
    return { how: outWords(out.how, outLife(this.current, last)), line: lineFor(out.how, this.startedAt + seat + out.turn, lastHits(this.current, seat)) }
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
      move: this.typed?.move ?? '',
      moveType: this.typed?.moveType ?? (byTable && !isDraw(this.current.table, winners) ? moveTypeOf(this.current) : null),
      note: this.typed?.note ?? '',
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

  /**
   * Takes the ending back, and with it the change that caused it, if the table ended the game by itself. What was typed stays for the next
   * ending; a type the table chose by itself doesn't, as the game may end another way next time.
   */
  backToGame(): void {
    const ending = this.ending
    if (!ending || this.saving) return
    const chosen = ending.byTable && ending.moveType === moveTypeOf(this.current!) ? null : ending.moveType
    this.typed = { move: ending.move, moveType: chosen, note: ending.note }
    this.ending = null
    this.saveFailed = false
    if (ending.byTable) this.undo()
  }

  changeLife(seat: number, delta: number): void {
    const before = this.current && shownLife(this.current.table.seats[seat])
    if (!this.enter({ kind: 'life', seat, delta }) || !this.current || before === null) return
    const last = this.current.timeline.at(-1)
    if (last?.kind !== 'life') return
    this.showQuick({ [seat]: last.delta })
    // The whole run of quick taps or a hold, as the tile shows it (the tester heard "lost 1 life" after holding down to 0): what really
    // changed, which near 0 can be less than what was asked; with Two-Headed Giant the team's life.
    const after = shownLife(this.current.table.seats[seat])
    this.announcement = `${this.teamName(seat)} ${last.delta > 0 ? 'gained' : 'lost'} ${Math.abs(last.delta)} life. ${lifeText(after)} life remaining.`
  }

  /** The ping orb: every opponent of `seat` loses `amount`; a drain gives `seat` the `gain` back. */
  ping(seat: number, amount = 1, gain = 0): void {
    if (!this.current || this.ending || this.picking) return
    const next = ping(this.current, seat, amount, gain, this.moment())
    if (next.timeline === this.current.timeline || next.timeline.length === 0) return
    this.current = next
    const entries = next.timeline.slice(changeStart(next.timeline))
    this.showQuick(Object.fromEntries(entries.flatMap(entry => (entry.kind === 'life' ? teamOf(next.table, entry.seat).map(mate => [mate, entry.delta]) : []))))
    this.announcement = `Each opponent lost ${amount} life.${gain > 0 ? ` ${this.teamName(seat)} gained ${gain}.` : ''}`
  }

  /** What the table asks before the first turn: who goes first, then who is second (core/running.ts). */
  get picking(): 'first' | 'second' | null {
    return this.current ? pickingOf(this.current) : null
  }

  /** Nothing while the table still asks who goes first or second: ending turn 1 then would choose the direction by itself. */
  endTurn(): void {
    if (this.picking) return
    if (this.enter({ kind: 'next-turn' }) && this.current?.table.active !== null) {
      this.announcement = `${this.names[this.current!.table.active!]}'s turn.`
    }
  }

  /**
   * "Pick first player": this seat goes first. With `rollDirection` the direction is rolled at once, written in the same moment so that Undo
   * takes both back; otherwise the table asks who is second, except with 2 players or teams, which have no direction to choose.
   */
  pickFirst(seat: number, rollDirection: boolean): void {
    if (!this.current || this.ending || this.picking !== 'first') return
    const { seats } = this.current.table
    const direction = rollDirection && seats.length > 2 && !this.teams ? drawDirection() : null
    this.current = chosenFirst(this.current, seat, direction, Date.now())
    const second = (seat + (direction === 'counterclockwise' ? -1 : 1) + seats.length) % seats.length
    this.announcement = direction ? `${this.names[seat]} starts, then ${this.names[second]}.` : `${this.names[seat]} starts.`
  }

  /** "Pick second player": one of the two neighbours of the first, which fixes the direction. */
  pickSecond(seat: number): void {
    const direction = this.current && secondChoices(this.current).get(seat)
    if (!direction || !this.enter({ kind: 'first', seat: this.current!.table.first!, direction })) return
    this.announcement = `${this.names[seat]} is second.`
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

  /** "Out" in answer to "Out?": out because of the limit it asked about. */
  knockOutAtLimit(seat: number): void {
    const how = this.current && askedLimit(this.current.table.seats[seat])
    if (how) this.knockOut(seat, how)
  }

  stillIn(seat: number): void {
    this.enter({ kind: 'still-in', seat })
  }

  /** "Can't lose" for the player and their team: nothing asks and life counts on below 0 while it is on. */
  toggleCantLose(seat: number): void {
    const on = !this.current?.table.seats[seat]?.cantLose
    if (this.enter({ kind: 'cant-lose', seat, on })) this.announcement = `${this.teamName(seat)} ${on ? "can't lose" : 'can lose again'}.`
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

  /** Now, and never the moment of the latest change: only what one ping wrote has the same one (`changeStart`), not the taps of two fingers. */
  private moment(): number {
    const now = Date.now()
    return this.current?.timeline.at(-1)?.at === now ? now + 1 : now
  }

  /** Adds a change to the timeline. Returns whether it did anything: nothing goes below 0, and a counter can't be set to what it is. */
  enter(entry: Change): boolean {
    if (!this.current || this.ending) return false
    const next = change(this.current, { ...entry, at: this.moment() } as Entry)
    if (next === this.current) return false
    this.current = next
    const won = wonBy(next)
    if (won) this.over(won, true)
    return true
  }

  /** The turn a roll of the planar die counts in: End turn starts again from free. */
  get planeTurn(): string {
    return this.current ? turnKey(this.current.table.turn, this.current.table.active) : ''
  }

  /** A new planar deck of these cards; with none (nothing kept on this phone) the die still works. */
  startPlanes(ids: string[]): void {
    this.planes = this.planechase ? startDeck(ids, planeCards.byId) : null
  }

  /**
   * As the window opens: a deck for a game kept before there were decks (et-29), or the cards now kept for one that started without any
   * (nothing kept on this phone then); this turn's rolls stay.
   */
  openPlanes(ids: string[]): void {
    if (this.planes && (this.planes.order.length > 0 || ids.length === 0)) return
    const { rolls = 0, turn = '', face = null } = this.planes ?? {}
    this.startPlanes(ids)
    if (this.planes) this.planes = { ...this.planes, rolls, turn, face }
  }

  rollPlanes(): void {
    if (this.planes && !this.ending) this.planes = roll(this.planes, this.planeTurn)
  }

  planeswalk(): void {
    if (this.planes && !this.ending) this.planes = planeswalk(this.planes, planeCards.byId)
  }

  /** "Back to …": the latest planeswalk taken back. */
  backPlane(): void {
    if (this.planes) this.planes = back(this.planes)
  }

  setPlaneCounters(counters: number): void {
    if (this.planes) this.planes = withCounters(this.planes, counters)
  }

  private showQuick(sums: Record<number, number>): void {
    clearTimeout(this.quickTimer)
    this.quick = sums
    this.quickTimer = setTimeout(() => (this.quick = {}), QUICK_TAPS)
  }

  protected clearQuick(): void {
    clearTimeout(this.quickTimer)
    this.quick = {}
  }
}
