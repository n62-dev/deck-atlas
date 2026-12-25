import type { Ending } from '../../core/ending'
import { back, planeswalk, roll, startDeck, turnKey, withCounters, type PlanarDeck } from '../../core/planar-deck'
import type { Running } from '../../core/running'
import { abandon, schemesIn, setInMotion, startSchemes, takeBack, withSchemeCounters, type SchemeDeck } from '../../core/scheme-deck'
import { planeCards } from '../../ui/planes.svelte'
import { schemeCards } from '../../ui/schemes.svelte'

/**
 * The cards in the middle of the table: Planechase's planar deck with its die (core/planar-deck.ts), or Archenemy's scheme deck
 * (core/scheme-deck.ts). Both are kept with the running game, not with the finished one, and the menu's Undo doesn't touch them.
 */
export class TableCards {
  current = $state.raw<Running | null>(null)
  /** Set once the game is over, until Done saves it. "Back to game" clears it again. */
  ending = $state.raw<Ending | null>(null)
  planechase = $state(false)
  /** With Planechase, the table's planar deck and its die. */
  planes = $state.raw<PlanarDeck | null>(null)
  /** In Archenemy, the archenemy's schemes. */
  schemes = $state.raw<SchemeDeck | null>(null)

  /** The turn a roll of the planar die or a scheme counts in: End turn starts again. */
  get cardTurn(): string {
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
    if (this.planes && !this.ending) this.planes = roll(this.planes, this.cardTurn)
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

  /** The archenemy's turn has begun and no scheme was set in motion in it. */
  get schemeWaits(): boolean {
    const table = this.current?.table
    return this.schemes !== null && !this.ending && table !== undefined && table.active !== null && table.active === table.first && this.schemes.turn !== this.cardTurn
  }

  /** As the window opens: the cards now kept, for a game that started without any. */
  openSchemes(): void {
    if (this.schemes && schemesIn(this.schemes).length === 0) this.schemes = startSchemes(schemeCards.ids)
  }

  nextScheme(): void {
    if (this.schemes && !this.ending) this.schemes = setInMotion(this.schemes, this.cardTurn, schemeCards.byId)
  }

  abandonScheme(id: string): void {
    if (this.schemes && !this.ending) this.schemes = abandon(this.schemes, id)
  }

  /** "Take back": the latest scheme or "Abandon". */
  backScheme(): void {
    if (this.schemes) this.schemes = takeBack(this.schemes)
  }

  setSchemeCounters(id: string, counters: number): void {
    if (this.schemes) this.schemes = withSchemeCounters(this.schemes, id, counters)
  }
}
