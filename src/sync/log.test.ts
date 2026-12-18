import { afterEach, expect, it, vi } from 'vitest'
import { fakeStorage } from '../db/test-phones'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.resetModules()
})

/** An IPv4 or IPv6 address, a port after a colon, or a `.local` name. */
const ADDRESS = /\d{1,3}(\.\d{1,3}){3}|[0-9a-f]{0,4}:[0-9a-f]{0,4}:|:\d|\.local\b/i

it('keeps the newest lines, each with the time to the millisecond', async () => {
  vi.stubGlobal('localStorage', fakeStorage())
  const { KEEP, note, readLog } = await import('./log')
  for (let i = 0; i < KEEP + 20; i++) note('phones', i)
  const lines = readLog()
  expect(lines).toHaveLength(KEEP)
  expect(lines[0]).toMatch(/^\d\d:\d\d:\d\d\.\d{3} phones 20$/)
  expect(lines.at(-1)).toMatch(new RegExp(` phones ${KEEP + 19}$`))
})

it('is still there after a reload', async () => {
  const storage = fakeStorage()
  vi.stubGlobal('localStorage', storage)
  ;(await import('./log')).note('join')
  vi.resetModules()
  const reloaded = await import('./log')
  expect(reloaded.readLog()).toEqual([expect.stringMatching(/ join$/)])
})

it('names an error by its kind, never by its message', async () => {
  const { kindOf } = await import('./log')
  expect(kindOf({ code: 'relay-failed', message: 'room 3f2a' })).toBe('relay-failed')
  expect(kindOf(Object.assign(new Error('to 192.168.43.1'), { kind: 'disconnected' }))).toBe('disconnected')
  expect(kindOf(new TypeError('room 3f2a'))).toBe('TypeError')
  expect(kindOf(undefined)).toBe('unknown')
})

/** Stands in for the browser's connection: candidates and states come as the test sends them, and `getStats` reports made-up ones. */
class FakeConnection extends EventTarget {
  iceConnectionState = 'new'
  async addIceCandidate({ candidate }: RTCIceCandidateInit) {
    if (candidate?.includes('tcp')) throw new DOMException('Error processing ICE candidate 192.168.43.9:9', 'OperationError')
  }
  async setRemoteDescription(_description: RTCSessionDescriptionInit) {}
  async getStats() {
    return new Map(Object.entries({
      L1: { id: 'L1', type: 'local-candidate', candidateType: 'host', address: '192.168.43.7', port: 50001 },
      L2: { id: 'L2', type: 'local-candidate', candidateType: 'srflx', address: '203.0.113.9', port: 50002 },
      R1: { id: 'R1', type: 'remote-candidate', candidateType: 'srflx', address: '203.0.113.9', port: 40001 },
      P1: { id: 'P1', type: 'candidate-pair', localCandidateId: 'L1', remoteCandidateId: 'R1', requestsSent: 6, responsesReceived: 0 },
      P2: { id: 'P2', type: 'candidate-pair', localCandidateId: 'L2', remoteCandidateId: 'R1', requestsSent: 3, responsesReceived: 0 },
    }))
  }
}

it('notes the shape of each candidate sent and got, whether both share a public IPv4, and what was tried, never an address (et-18)', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout'] })
  vi.stubGlobal('localStorage', fakeStorage())
  vi.stubGlobal('RTCPeerConnection', FakeConnection)
  const { loggedPeerConnection, readLog } = await import('./log')
  const connection = new (loggedPeerConnection()!)() as unknown as FakeConnection
  const send = (candidate: string) => connection.dispatchEvent(Object.assign(new Event('icecandidate'), { candidate: { candidate } }))
  send('candidate:1 1 udp 2122260223 4b1d3c2e-made-up.local 54321 typ host generation 0')
  send('candidate:2 1 udp 2122260223 9f8e7d6c-made-up.local 54322 typ host generation 0')
  send('candidate:3 1 udp 1686052607 203.0.113.9 54323 typ srflx raddr 0.0.0.0 rport 0 generation 0')
  send('candidate:4 1 udp 2122197247 2001:db8:4:5::7 54324 typ host generation 0')
  for (const errorCode of [701, 701]) {
    connection.dispatchEvent(Object.assign(new Event('icecandidateerror'), { errorCode, address: '192.168.43.7', port: 54325, errorText: 'STUN 192.168.43.7' }))
  }
  await connection.setRemoteDescription({ type: 'offer', sdp: 'v=0\r\na=candidate:5 1 udp 1686052607 203.0.113.9 40001 typ srflx raddr 0.0.0.0 rport 0\r\n' })
  // Once in the description and once more by itself, as Trystero may do: counted once.
  await connection.addIceCandidate({ candidate: 'candidate:5 1 udp 1686052607 203.0.113.9 40001 typ srflx raddr 0.0.0.0 rport 0' })
  await connection.addIceCandidate({ candidate: 'candidate:6 1 udp 2122260223 fe80::1234:5678 40002 typ host' })
  await connection.addIceCandidate({ candidate: 'candidate:7 1 tcp 1518280447 100.72.1.2 9 typ host tcptype active' }).catch(() => {})
  const change = (state: string) => {
    connection.iceConnectionState = state
    connection.dispatchEvent(new Event('iceconnectionstatechange'))
  }
  change('checking')
  await vi.advanceTimersByTimeAsync(5000)
  await vi.waitFor(() => expect(readLog()).toHaveLength(3))
  change('failed')
  await vi.waitFor(() => expect(readLog()).toHaveLength(5))

  const events = readLog().map(line => line.slice(13))
  const tried = 'offered host 1 srflx 1 / srflx 1, pairs 2, requests 9, responses 0'
  const shapes = 'sent host mdns udp ×2, srflx v4-public udp, host v6-global udp; got srflx v4-public udp, host v6-link-local udp, host v4-cgnat tcp; ' +
    'same public v4 yes; errors 701 ×2, addIceCandidate OperationError'
  expect(events).toEqual(['ice #1 checking', `ice #1 still checking after 5 s, ${tried}`, `ice #1 ${shapes}`, `ice #1 failed, ${tried}`, `ice #1 ${shapes}`])
  for (const event of events) expect(event).not.toMatch(ADDRESS)
})
