import type { ChroniclePage } from './features/chronicle/Chronicle.svelte'
import type { Area } from './ui/areas'

/**
 * Chronicle's inner screens, kept for App.svelte: the pages above its first screen (a player's or a game's), newest last, and a deck's page that Chronicle
 * opened in Atlas. Back closes the newest page; a deck's page goes back to Chronicle with its pages as they were. The other way round, a deck's
 * page opens Chronicle (fb-9): Games with the deck chosen, or a game's page; back from there returns to the deck's page, and from it to
 * what was below it. Features don't import each other, so the way from one area to the other and back goes through here. Going to an area
 * any other way closes them.
 */
export class ChronicleScreens {
  pages = $state<ChroniclePage[]>([])
  /** The deck's page open in Atlas was opened from Chronicle. */
  deckOpen = $state(false)
  /**
   * Chronicle was opened from this deck's page: Chronicle's pages and `deckOpen` as they were before, to go back to, and how many pages it
   * opened with (1 for a game's page, 0 for Games).
   */
  fromDeck = $state<{ deck: string; pages: ChroniclePage[]; deckOpen: boolean; base: number } | null>(null)

  /**
   * `show` puts App on an area, with a deck's page open in Atlas or none. It closes nothing else: it is only called from Chronicle, or from
   * Atlas on its first screen, where nothing else is open.
   */
  constructor(private readonly show: (area: Area, deck?: string) => void) {}

  /** A deck's page in Atlas, opened from Chronicle. */
  openDeck(id: string) {
    this.show('atlas', id)
    this.deckOpen = true
  }

  /** The deck's page in Atlas has closed (or none is open): back to Chronicle if it was opened there. */
  deckClosed() {
    if (!this.deckOpen) return
    this.deckOpen = false
    this.show('chronicle')
  }

  /** Chronicle from a deck's page in Atlas: Games (Chronicle.svelte's `showDeckGames` chooses the deck), or this game's page. */
  openFromDeck(deck: string, game?: string) {
    this.fromDeck = { deck, pages: this.pages, deckOpen: this.deckOpen, base: game ? 1 : 0 }
    this.deckOpen = false
    this.pages = game ? [{ game }] : []
    this.show('chronicle')
  }

  /** Back in Chronicle: the newest page closes, or the deck's page it was opened from comes back. false on the ranking, where back goes home. */
  back(): boolean {
    const from = this.fromDeck
    if (from && this.pages.length <= from.base) {
      this.fromDeck = null
      this.pages = from.pages
      this.show('atlas', from.deck)
      this.deckOpen = from.deckOpen
      return true
    }
    if (!this.pages.length) return false
    this.pages = this.pages.slice(0, -1)
    return true
  }

  /** To another area, or home. */
  leave() {
    this.pages = []
    this.deckOpen = false
    this.fromDeck = null
  }
}
