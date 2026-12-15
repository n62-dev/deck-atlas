import { joinRoom } from 'trystero'
import { pack, unpack } from './file'
import { roomName } from './group-key'

/** The connection to the group's other phones on the same Wi-Fi. See "Over the same Wi-Fi" in docs/data-and-sync.md. */

/**
 * Public Nostr relays through which the phones find each other. They see IP addresses, but no group data. index.html has
 * to allow each of them. Phones only meet on a relay they share, so replace them one at a time.
 */
export const RELAYS = [
  'wss://relay.primal.net',
  'wss://relay.snort.social',
  'wss://relay.ditto.pub',
  'wss://relay.mostro.network',
  'wss://bucket.coracle.social',
  'wss://relay.guggero.org',
]

/**
 * Tells a phone its address as others see it. Browsers hide the address in the Wi-Fi from web apps, and without another one
 * two phones can't connect. It sees the IP address, but no group data.
 */
const STUN = 'stun:stun.cloudflare.com:3478'

/** Records per message. Years of games at once would make a running game stutter. */
const PIECE = 50

export interface Handlers {
  /** What a phone gets when it connects. */
  everything: () => Promise<unknown[]>
  receive: (records: unknown[]) => Promise<void>
  /** Something arrived that can't be read, most likely from a newer version. */
  onProblem: () => void
  /** How many phones are connected now. */
  onPhones: (count: number) => void
}

export interface Connection {
  /** Gives records to every connected phone. The others get them when they connect. */
  send: (records: unknown[]) => Promise<void>
  leave: () => Promise<void>
}

/** Sending fails when the other phone is gone. It gets everything when it comes back. */
const isGone = () => {}

export async function connect(key: string, { everything, receive, onProblem, onPhones }: Handlers): Promise<Connection> {
  const room = joinRoom(
    {
      appId: 'atlas.n62.dev',
      password: key,
      // All tabs of a phone are the same user.
      identity: 'local',
      rtcConfig: { iceServers: [{ urls: STUN }] },
      relayConfig: { urls: RELAYS, warnOnRelayFailure: false },
    },
    await roomName(key)
  )
  // Packed like a file: compressed, and an older app notices that it has to be updated.
  const messages = room.makeAction<string>('records')

  async function send(records: unknown[], target: string | null = null) {
    for (let start = 0; start < records.length; start += PIECE) {
      await messages.send(await pack(records.slice(start, start + PIECE), key), { target })
    }
  }

  messages.onMessage(async text => {
    const records = await unpack(text, key).catch(() => null)
    if (records) await receive(records)
    else onProblem()
  })
  // Users, not peers: every tab is a peer, also this phone's own other tabs.
  const count = () => onPhones(Object.keys(room.getUsers()).length)
  room.onPeerJoin(async ({ peerId }) => {
    count()
    await send(await everything(), peerId).catch(isGone)
  })
  room.onPeerLeave(count)

  return { send: records => send(records).catch(isGone), leave: () => room.leave() }
}
