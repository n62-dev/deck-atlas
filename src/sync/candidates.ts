/**
 * What one WebRTC connection's ICE candidates looked like, for the connection log (et-18): the type, the kind of address and the protocol, such
 * as `host mdns udp`. Never the address, port or `.local` name. The public IPv4 addresses that STUN reported are kept in memory only, to say
 * whether both phones share one, as on one hotspot.
 */

/** The kind of a candidate's address: `mdns` is a hidden `.local` name. */
export function addressShape(address: string): string {
  const lower = address.toLowerCase()
  if (lower.endsWith('.local')) return 'mdns'
  const v4 = lower.match(/^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/)
  if (v4) {
    const [first, second] = [Number(v4[1]), Number(v4[2])]
    if (first === 10 || (first === 172 && second >= 16 && second < 32) || (first === 192 && second === 168)) return 'v4-private'
    if (first === 100 && second >= 64 && second < 128) return 'v4-cgnat'
    if (first === 169 && second === 254) return 'v4-link-local'
    return first === 0 || first === 127 || first >= 224 ? 'v4-other' : 'v4-public'
  }
  if (lower.includes(':')) {
    if (/^fe[89ab]/.test(lower)) return 'v6-link-local'
    if (/^f[cd]/.test(lower)) return 'v6-ula'
    return /^[23][0-9a-f]{0,3}:/.test(lower) ? 'v6-global' : 'v6-other'
  }
  return 'other'
}

/**
 * Reads a candidate line, `candidate:… udp <priority> <address> <port> typ srflx …` (with `a=` in a description): `key` tells repeats apart,
 * `text` is what is logged. Undefined for the empty end-of-candidates.
 */
export function readCandidate(line: string): { key: string; text: string; v4?: string } | undefined {
  const parts = line.replace(/^a=/, '').trim().split(/\s+/)
  const typ = parts.indexOf('typ')
  if (typ < 6) return undefined
  const [protocol, address, type] = [parts[2].toLowerCase(), parts[4], parts[typ + 1]]
  const v4 = type === 'srflx' && address.includes('.') ? address : undefined
  return { key: parts.slice(0, typ + 2).join(' '), text: `${type} ${addressShape(address)} ${protocol}`, v4 }
}

/** "host mdns udp ×2, srflx v4-public udp", in the order first seen. */
function counted(texts: string[]): string {
  const counts = new Map<string, number>()
  for (const text of texts) counts.set(text, (counts.get(text) ?? 0) + 1)
  return [...counts].map(([text, count]) => (count > 1 ? `${text} ×${count}` : text)).join(', ') || 'none'
}

/** The candidates one connection sent and got, and the errors on the way. */
export class Candidates {
  #seen = { sent: new Map<string, string>(), got: new Map<string, string>() }
  #v4 = { sent: new Set<string>(), got: new Set<string>() }
  #errors: string[] = []

  add(side: 'sent' | 'got', line: unknown): void {
    // Called on the connection's way: reading the log's line must never stop it.
    const candidate = typeof line === 'string' ? readCandidate(line) : undefined
    if (!candidate) return
    this.#seen[side].set(candidate.key, candidate.text)
    if (candidate.v4) this.#v4[side].add(candidate.v4)
  }

  /** An `icecandidateerror` code, or a failed `addIceCandidate` by its name. Never a message. */
  error(kind: string): void {
    this.#errors.push(kind)
  }

  /** "sent host mdns udp ×2, srflx v4-public udp; got srflx v4-public udp; same public v4 yes", and the errors if there were any. */
  summary(): string {
    const { sent, got } = this.#v4
    const same = !sent.size || !got.size ? 'unknown' : [...sent].some(address => got.has(address)) ? 'yes' : 'no'
    const errors = this.#errors.length ? `; errors ${counted(this.#errors)}` : ''
    return `sent ${counted([...this.#seen.sent.values()])}; got ${counted([...this.#seen.got.values()])}; same public v4 ${same}${errors}`
  }
}
