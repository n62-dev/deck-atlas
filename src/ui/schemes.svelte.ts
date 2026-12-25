import type { SchemeCard } from '../core/schemes'
import { isStale } from './kept-cards'
import { fetchSchemes, loadSchemes, type KeptSchemes } from './scheme-cards'

/** What this phone keeps of Archenemy's schemes, for the start screen and the table's window: only their texts (scheme-cards.ts). */
class Schemes {
  kept = $state.raw<KeptSchemes | null>(loadSchemes())
  private asking = false

  /** The cards by id, for the deck. */
  readonly byId = $derived<Record<string, SchemeCard>>(Object.fromEntries((this.kept?.cards ?? []).map(card => [card.id, card])))

  get ids(): string[] {
    return (this.kept?.cards ?? []).map(card => card.id)
  }

  /** Asks Scryfall for the list if there is none or it is a week old; what is kept stays if that fails. */
  async refresh(): Promise<void> {
    if (this.asking || !isStale(this.kept) || globalThis.navigator?.onLine === false) return
    this.asking = true
    try {
      this.kept = await fetchSchemes()
    } catch {
      // The window says that there are no cards; the next time the start screen shows Archenemy it asks again.
    } finally {
      this.asking = false
    }
  }
}

export const schemeCards = new Schemes()
