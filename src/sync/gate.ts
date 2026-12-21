import { BLOCK, MINUTE, RATES, SIZES, type Rates } from './limits'
import type { Incoming } from './room-port'

/**
 * The gate every message passes before it is put together (`onReceive`: it sees the sender and the size first). Docs/members-design.md section 4:
 * - Someone who isn't heard (not on the list, or this phone itself) is connected and ignored: refused, with nothing kept about them, so a stranger can't fill the memory.
 * - A heard phone is blocked for `BLOCK` (10 minutes, Norman 2026-12-21, R1 of docs/members-attack-review.md) when a message is over the limit of its action or
 *   it sends more than `Rates` a minute, and by whoever calls `block`: one forged signature stops reading from that phone. The block follows the phone's user id,
 *   not the connection: connecting again (a new peer id) doesn't lift it, and after the 10 minutes the phone is let in again, with a fresh count.
 */
export class Gate {
  /** User id -> when its block ends. Only heard phones get in here: the list's size bounds it. */
  #blocked = new Map<string, number>()
  #windows = new Map<string, { since: number; messages: number; bytes: number; edits: number }>()

  constructor(
    /** Is this user on the list (and not us)? */
    private heard: (userId: string) => boolean,
    private sizes: Record<string, number> = SIZES,
    private rates: Rates = RATES,
    private clock: () => number = Date.now,
  ) {}

  isBlocked = (userId: string): boolean => {
    const until = this.#blocked.get(userId)
    if (until === undefined) return false
    if (this.clock() < until) return true
    this.#blocked.delete(userId)
    return false
  }

  block(userId: string): void {
    this.#blocked.set(userId, this.clock() + BLOCK)
    this.#windows.delete(userId)
  }

  #window(userId: string) {
    const now = this.clock()
    let window = this.#windows.get(userId)
    if (!window || now - window.since >= MINUTE) this.#windows.set(userId, window = { since: now, messages: 0, bytes: 0, edits: 0 })
    return window
  }

  /** `onReceive` of the action `action`. */
  allow(action: string, { userId, byteLength }: Incoming): boolean {
    if (!this.heard(userId) || this.isBlocked(userId)) return false
    const limit = this.sizes[action]
    const window = this.#window(userId)
    window.messages++
    window.bytes += byteLength
    if (limit === undefined || byteLength > limit || window.messages > this.rates.messages || window.bytes > this.rates.bytes) {
      this.block(userId)
      return false
    }
    return true
  }

  /** Counts edits that a message holds; false, and blocked, once a phone has sent more than it may in a minute. */
  charge(userId: string, edits: number): boolean {
    if (this.isBlocked(userId)) return false
    const window = this.#window(userId)
    window.edits += edits
    if (window.edits <= this.rates.edits) return true
    this.block(userId)
    return false
  }
}
