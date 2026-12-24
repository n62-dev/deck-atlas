import type { Incoming, JoinRoom, PeerContext, Port, RoomConfig, RoomPort } from './room-port'

/**
 * For tests only: Trystero's rooms without a network. Phones that join the same app, room name and password are in one room; each joins with its identity's user id,
 * sees the others join, and sends them JSON text. What Trystero does before a message arrives is done as it does it: the size is checked against `maxReceiveBytes`
 * and `onReceive` is asked (with the sender and the size) before `onMessage` gets the text. Deliveries to one phone stay in the order they were sent.
 */
export class FakeWorld {
  #rooms = new Map<string, Set<FakeRoom>>()
  pending = new Set<Promise<unknown>>()
  /** Everything that was sent, and whether it got through the receiver's gate. */
  log: { from: string; to: string; action: string; bytes: number; delivered: boolean; text: string }[] = []
  /** The order phones joined in, so a test can tell a user id from a phone. */
  joined: FakeRoom[] = []

  /** What phones pass to `connectGroup` as `join`. */
  join: JoinRoom = (config, roomId) => new FakeRoom(this, config, roomId)

  roomsOf(key: string) {
    if (!this.#rooms.has(key)) this.#rooms.set(key, new Set())
    return this.#rooms.get(key)!
  }

  track<T>(promise: Promise<T>): Promise<T> {
    this.pending.add(promise)
    void promise.finally(() => this.pending.delete(promise)).catch(() => {})
    return promise
  }

  /** Waits until nothing is being delivered. The phones' own work (replay, batches) is waited for by their `idle()`. */
  async settle() {
    for (let rounds = 0; rounds < 100 && this.pending.size > 0; rounds++) await Promise.allSettled([...this.pending])
    await new Promise(resolve => setTimeout(resolve, 0))
  }

  /** Messages that were sent by `from` (a user id) to `to`, by action. */
  sent(from: string, to: string, action?: string) {
    return this.log.filter(line => line.from === from && line.to === to && (action === undefined || line.action === action))
  }
}

interface Actions {
  messages: ((data: string, context: PeerContext) => unknown)[]
  receive: ((context: Incoming) => boolean | Promise<boolean>)[]
}

export class FakeRoom implements RoomPort {
  readonly peerId = crypto.randomUUID()
  readonly userId: string
  #actions = new Map<string, Actions>()
  #joins: ((context: PeerContext) => unknown)[] = []
  #leaves: ((context: PeerContext) => unknown)[] = []
  #inbox: Promise<unknown> = Promise.resolve()
  #left = false
  #key: string

  constructor(readonly world: FakeWorld, readonly config: RoomConfig, roomId: string) {
    this.userId = config.identity.userId
    this.#key = `${config.appId}|${roomId}|${config.password}`
    world.joined.push(this)
    // Others see it join, and it sees them, once its handlers are in (as in Trystero, where a connection takes a moment: here a tick of the timer).
    world.track(new Promise(resolve => setTimeout(resolve, 0)).then(() => {
      for (const other of [...world.roomsOf(this.#key)]) {
        other.#joins.forEach(handler => handler({ peerId: this.peerId, userId: this.userId }))
        this.#joins.forEach(handler => handler({ peerId: other.peerId, userId: other.userId }))
      }
      world.roomsOf(this.#key).add(this)
    }))
  }

  #action(name: string): Actions {
    if (!this.#actions.has(name)) this.#actions.set(name, { messages: [], receive: [] })
    return this.#actions.get(name)!
  }

  makeAction = (name: string): Port => ({
    send: async (data, { target } = {}) => {
      if (this.#left) return
      const targets = target === undefined ? undefined : Array.isArray(target) ? target : [target]
      for (const other of this.world.roomsOf(this.#key)) {
        if (other === this || (targets && !targets.includes(other.peerId))) continue
        other.#deliver(name, data, this)
      }
    },
    onMessage: handler => void this.#action(name).messages.push(handler),
    onReceive: handler => void this.#action(name).receive.push(handler),
  })

  #deliver(name: string, data: string, from: FakeRoom) {
    const bytes = new TextEncoder().encode(data).length
    this.#inbox = this.#inbox.then(async () => {
      const incoming: Incoming = { peerId: from.peerId, userId: from.userId, byteLength: bytes }
      const action = this.#action(name)
      let delivered = !this.#left && bytes <= this.config.maxReceiveBytes
      for (const ask of action.receive) delivered &&= await ask(incoming)
      this.world.log.push({ from: from.userId, to: this.userId, action: name, bytes, delivered, text: data })
      if (delivered) for (const handler of action.messages) this.world.track(Promise.resolve(handler(data, { peerId: from.peerId, userId: from.userId })))
    })
    this.world.track(this.#inbox)
  }

  onPeerJoin = (handler: (context: PeerContext) => unknown) => void this.#joins.push(handler)
  onPeerLeave = (handler: (context: PeerContext) => unknown) => void this.#leaves.push(handler)
  onError = () => {}

  get isLeft() {
    return this.#left
  }

  /** The connection breaks off, as a Wi-Fi that goes away: both sides see the other leave, and nothing arrives until `back`. */
  drop() {
    const others = this.world.roomsOf(this.#key)
    others.delete(this)
    for (const other of others) {
      other.#leaves.forEach(handler => handler({ peerId: this.peerId, userId: this.userId }))
      this.#leaves.forEach(handler => handler({ peerId: other.peerId, userId: other.userId }))
    }
  }

  /** The connection is made again, with the same ids. */
  back() {
    const others = this.world.roomsOf(this.#key)
    for (const other of others) {
      other.#joins.forEach(handler => handler({ peerId: this.peerId, userId: this.userId }))
      this.#joins.forEach(handler => handler({ peerId: other.peerId, userId: other.userId }))
    }
    others.add(this)
  }

  async leave() {
    if (this.#left) return
    this.#left = true
    const others = this.world.roomsOf(this.#key)
    others.delete(this)
    for (const other of others) other.#leaves.forEach(handler => handler({ peerId: this.peerId, userId: this.userId }))
  }
}
