import type { ChroniclePage } from './features/chronicle/Chronicle.svelte'
import type { Area } from './ui/areas'

/**
 * Chronicle's inner screens, kept for App.svelte: the pages above its first screen (a player's or a game's), newest last, and a deck's page that Chronicle
 * opened in Atlas. Back closes the newest page; a deck's page goes back to Chronicle with its pages as they were. Features don't import
 * each other, so the way from one area to the other and back goes through here. Going to an area any other way closes them.
 */
export class ChronicleScreens {
  pages = $state<ChroniclePage[]>([])
  /** The deck's page open in Atlas was opened from Chronicle. */
  deckOpen = $state(false)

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

  /** Back in Chronicle: the newest page closes. false on the ranking, where back goes home. */
  back(): boolean {
    if (!this.pages.length) return false
    this.pages = this.pages.slice(0, -1)
    return true
  }

  /** To another area, or home. */
  leave() {
    this.pages = []
    this.deckOpen = false
  }
}
