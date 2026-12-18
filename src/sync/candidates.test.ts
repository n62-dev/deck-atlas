import { expect, it } from 'vitest'
import { addressShape, Candidates, readCandidate } from './candidates'

it('tells the kind of an address, never more', () => {
  const shapes = {
    'a1b2c3d4-made-up.local': 'mdns',
    '10.0.0.4': 'v4-private',
    '172.20.1.5': 'v4-private',
    '192.168.43.7': 'v4-private',
    '172.32.0.1': 'v4-public',
    '100.64.0.1': 'v4-cgnat',
    '100.127.255.1': 'v4-cgnat',
    '100.128.0.1': 'v4-public',
    '169.254.3.4': 'v4-link-local',
    '203.0.113.9': 'v4-public',
    '0.0.0.0': 'v4-other',
    '2001:db8:4:5::7': 'v6-global',
    '2A02:810D::1': 'v6-global',
    'fe80::1234:5678': 'v6-link-local',
    'fd12:3456::9': 'v6-ula',
    '::1': 'v6-other',
    'made-up': 'other',
  }
  for (const [address, shape] of Object.entries(shapes)) expect(addressShape(address), address).toBe(shape)
})

it('reads a candidate line as its type, shape and protocol', () => {
  expect(readCandidate('candidate:3 1 udp 1686052607 203.0.113.9 54323 typ srflx raddr 0.0.0.0 rport 0')).toMatchObject({
    text: 'srflx v4-public udp',
    v4: '203.0.113.9',
  })
  expect(readCandidate('a=candidate:7 1 TCP 1518280447 fd12:3456::9 9 typ host tcptype active')?.text).toBe('host v6-ula tcp')
  expect(readCandidate('')).toBeUndefined()
  expect(readCandidate('candidate:broken')).toBeUndefined()
})

it('says whether both phones share a public IPv4, and nothing when it can’t tell', () => {
  const summary = (sent: string[], got: string[]) => {
    const candidates = new Candidates()
    for (const address of sent) candidates.add('sent', `candidate:1 1 udp 1 ${address} 5000 typ srflx`)
    for (const address of got) candidates.add('got', `candidate:2 1 udp 1 ${address} 6000 typ srflx`)
    return candidates.summary()
  }
  expect(summary(['203.0.113.9'], ['203.0.113.9'])).toMatch(/same public v4 yes$/)
  expect(summary(['203.0.113.9'], ['198.51.100.4'])).toMatch(/same public v4 no$/)
  expect(summary(['203.0.113.9'], [])).toBe('sent srflx v4-public udp; got none; same public v4 unknown')
})
