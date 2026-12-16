import type { Area } from './ui/areas'

/**
 * Chronicle's inner screens, kept for App.svelte: a deck's page that Chronicle opened in Atlas goes back to Chronicle when it closes.
 * Features don't import each other, so the way from one area to the other and back goes through here. Going to an area any other way
 * forgets it.
 */
export class ChronicleScreens {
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

  /** To another area, or home. */
  leave() {
    this.deckOpen = false
  }
}
