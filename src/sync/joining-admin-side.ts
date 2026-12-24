import type { Welcome } from '../crypto/joining'
import type { PublicKeys } from '../crypto/keys'
import type { Rank } from '../crypto/list'

/** What the admin's side of the one-time joining room offers; what happens in the room is written at the top of `joining-room.ts`. */

export interface Candidate {
  /** The phone id: what the new device's code showed. */
  id: string
  keys: PublicKeys
  userId: string
  /** The check code of both codes and both nonces. */
  check: string
  /** Either side got the other's code as text: the two people compare the check codes before the admin goes on (`introduce`). */
  compare: boolean
}

export interface AdminSide {
  /** The new device, once its keys have been checked against its code and its nonce against its commitment. A refused device comes the same way. */
  candidate: Promise<Candidate>
  /** Sends `names` once, after the two people said the check codes match. Without anything to compare this is done at once. Does nothing for a refused device. */
  introduce: () => Promise<void>
  /** Its user confirmed (`go`); the rank of the list it holds, null if it holds none. */
  went: Promise<{ rank: Rank | null }>
  /** Sends the welcome (after `went`) and returns once the new device has said `got`; throws if it never does (asking again sends it again). For a device that doesn't know `got`: returns once it is sent, and the room is left later, when that device has left it (at most `STAY`). */
  welcome: (welcome: Welcome) => Promise<void>
  /** The new device's person stopped (the check codes differ), or it sent a reveal that is not its commitment: nothing will come. */
  stopped: Promise<void>
  /** The room's time is up (`expires`, from the start of the joining): nothing will come, and nothing is signed either; not the new device's doing (bug hunt J10). */
  expired: Promise<void>
  /** The new device runs another protocol version (`protocol.ts`): it is not gone on with. Which of the two is the older one: this device or the other. */
  outdated: Promise<'this' | 'other'>
  /** This side stops: tells the other, and leaves the room. */
  stop: () => Promise<void>
  close: () => Promise<void>
}
