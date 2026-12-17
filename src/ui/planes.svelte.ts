import { deckCards, type PlaneCard, type PlaneSet } from '../core/planes'
import { fetchPlanes, isStale, loadPlanes, type KeptPlanes } from './plane-cards'
import { keepPicture, keptPictures, removePictures } from './plane-pictures'

const offline = () => globalThis.navigator?.onLine === false

/**
 * What this phone keeps of Planechase's cards, for the table's window and Settings › Battlefield › Planechase: the list (plane-cards.ts),
 * how many pictures are kept (plane-pictures.ts), and Download planes while it runs.
 */
class Planes {
  kept = $state.raw<KeptPlanes | null>(loadPlanes())
  /** Scryfall is being asked for the list. */
  asking = $state(false)
  /** Why the latest ask failed, until the next one. */
  problem = $state<'offline' | 'failed' | null>(null)
  /** The pictures kept, by address; null until counted. */
  pictures = $state.raw<Set<string> | null>(null)
  /** Download planes: how far it got, while it runs. */
  download = $state.raw<{ done: number; total: number } | null>(null)
  private stopped = false

  /** The cards by id, for the deck. */
  get byId(): Record<string, PlaneCard> {
    return Object.fromEntries((this.kept?.cards ?? []).map(card => [card.id, card]))
  }

  /** The cards a new deck is made of. */
  deck(sets: PlaneSet[]): PlaneCard[] {
    return deckCards(this.kept?.cards ?? [], sets)
  }

  /** Asks Scryfall for the list if there is none or it is a week old, or always (`force`, Refresh). Returns whether a list is kept. */
  async refresh(force = false): Promise<boolean> {
    if (this.asking || (!force && !isStale(this.kept))) return this.kept !== null
    if (offline()) {
      this.problem = 'offline'
      return this.kept !== null
    }
    this.asking = true
    this.problem = null
    try {
      this.kept = await fetchPlanes()
    } catch {
      this.problem = offline() ? 'offline' : 'failed'
    } finally {
      this.asking = false
    }
    return this.kept !== null
  }

  async countPictures(): Promise<void> {
    this.pictures = await keptPictures()
  }

  /** Download planes: the list if there is none, then every picture of these sets that isn't kept yet, a few at a time. Stop ends it. */
  async downloadAll(sets: PlaneSet[]): Promise<void> {
    if (this.download) return
    this.stopped = false
    this.download = { done: 0, total: 0 }
    try {
      if (!(await this.refresh())) return
      const kept = await keptPictures()
      const missing = this.deck(sets).map(card => card.image).filter(url => !kept.has(url))
      let done = 0
      this.download = { done, total: missing.length }
      const next = async (): Promise<void> => {
        while (!this.stopped && missing.length > 0) {
          const url = missing.shift()!
          if (!(await keepPicture(url))) {
            this.problem = offline() ? 'offline' : 'failed'
            this.stopped = true
          }
          this.download = { done: ++done, total: this.download!.total }
        }
      }
      await Promise.all([next(), next(), next()])
    } finally {
      this.download = null
      await this.countPictures()
    }
  }

  stop(): void {
    this.stopped = true
  }

  async removeAll(): Promise<void> {
    this.stop()
    await removePictures()
    await this.countPictures()
  }

  /** A picture was just kept by the window: counted without asking the cache again. */
  counted(url: string): void {
    if (this.pictures && !this.pictures.has(url)) this.pictures = new Set([...this.pictures, url])
  }
}

export const planeCards = new Planes()
