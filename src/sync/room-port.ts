import { joinRoom } from 'trystero'
import type { LineIdentity } from '../crypto/identity'
import { RELAYS, STUN } from './connection'
import { loggedPeerConnection } from './log'

/**
 * What the members code uses of Trystero, so that a test can put a fake room in its place (`fake-room.ts`) and nothing else here names the library. Messages are
 * JSON text, so that the size Trystero reports before a message arrives (`onReceive`) is the size of what we then read.
 */

export interface PeerContext {
  peerId: string
  userId: string
}

export interface Incoming extends PeerContext {
  byteLength: number
}

export interface Port {
  send: (data: string, options?: { target?: string | string[] }) => Promise<unknown>
  onMessage: (handler: (data: string, context: PeerContext) => unknown) => unknown
  /** Asked before a message is put together: false drops it. Trystero also drops anything over `maxReceiveBytes`. */
  onReceive: (handler: (context: Incoming) => boolean | Promise<boolean>) => unknown
}

export interface RoomPort {
  makeAction: (name: string) => Port
  onPeerJoin: (handler: (context: PeerContext) => unknown) => unknown
  onPeerLeave: (handler: (context: PeerContext) => unknown) => unknown
  onError: (handler: (error: { code: string; peerId?: string }) => unknown) => unknown
  leave: () => Promise<unknown>
}

export interface RoomConfig {
  appId: string
  password: string
  identity: LineIdentity
  maxReceiveBytes: number
}

export type JoinRoom = (config: RoomConfig, roomId: string) => RoomPort

export const APP_ID = 'atlas.n62.dev'

/** The real one: Trystero over the public relays, as the group's connection has always been made (see connection.ts). */
export const joinReal: JoinRoom = (config, roomId) =>
  joinRoom({
    ...config,
    rtcConfig: { iceServers: [{ urls: STUN }] },
    relayConfig: { urls: RELAYS, warnOnRelayFailure: false },
    rtcPolyfill: loggedPeerConnection(),
  }, roomId) as unknown as RoomPort
