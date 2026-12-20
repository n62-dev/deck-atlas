import { MINUTE, RATES, SIZES, type Rates } from './limits'
import type { Incoming } from './room-port'

/**
 * The gate every message passes before it is put together (`onReceive`: it sees the sender and the size first). Docs/members-design.md section 4:
 * - Someone who isn't heard (not on the list, or this phone itself) is connected and ignored: refused, with nothing kept about them, so a stranger can't fill the memory.
 * - A heard phone is blocked for the rest of the connection when a message is over the limit of its action or it sends more than `Rates` a minute, and
 *   by whoever calls `block`: one forged signature stops reading from that phone. It is let in again when it connects again (`forget`: a new peer id).
 */
export class Gate {
  #blocked = new Set<string>()
  #windows = new Map<string, { since: number; messages: number; bytes: number; edits: number }>()

  constructor(
    /** Is this user on the list (and not us)? */
    private heard: (userId: string) => boolean,
    private sizes: Record<string, number> = SIZES,
    private rates: Rates = RATES,
    private clock: () => number = Date.now,
  ) {}

  isBlocked = (peerId: string) => this.#blocked.has(peerId)

  block(peerId: string): void {
    this.#blocked.add(peerId)
    this.#windows.delete(peerId)
  }

  forget(peerId: string): void {
    this.#blocked.delete(peerId)
    this.#windows.delete(peerId)
  }

  #window(peerId: string) {
    const now = this.clock()
    let window = this.#windows.get(peerId)
    if (!window || now - window.since >= MINUTE) this.#windows.set(peerId, window = { since: now, messages: 0, bytes: 0, edits: 0 })
    return window
  }

  /** `onReceive` of the action `action`. */
  allow(action: string, { peerId, userId, byteLength }: Incoming): boolean {
    if (!this.heard(userId) || this.#blocked.has(peerId)) return false
    const limit = this.sizes[action]
    const window = this.#window(peerId)
    window.messages++
    window.bytes += byteLength
    if (limit === undefined || byteLength > limit || window.messages > this.rates.messages || window.bytes > this.rates.bytes) {
      this.block(peerId)
      return false
    }
    return true
  }

  /** Counts edits that a message holds; false, and blocked, once a phone has sent more than it may in a minute. */
  charge(peerId: string, edits: number): boolean {
    if (this.#blocked.has(peerId)) return false
    const window = this.#window(peerId)
    window.edits += edits
    if (window.edits <= this.rates.edits) return true
    this.block(peerId)
    return false
  }
}
