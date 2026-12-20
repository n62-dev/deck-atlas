import encodeQR from 'qr'
import decodeQR from 'qr/decode.js'
import { it } from 'vitest'
import { toBase64 } from '../../src/sync/bytes'

/**
 * How large the two codes of joining get, and whether the repo's decoder reads them from a picture the size the scanner uses (640 pixels
 * on the long side; the code filling `share` of it), slightly blurred. Made-up random keys of the right lengths.
 *   npx vitest run -c spikes/members/vitest.config.ts spikes/members/qr.test.ts --silent=false
 */
const bytes = (n: number) => crypto.getRandomValues(new Uint8Array(n))
const url = (b: Uint8Array) => toBase64(b).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
const LINK = 'https://atlas.n62.dev/#'

/** What each code holds, as text. P-256 public keys raw (65 bytes); ML-DSA-65 1952, ML-KEM-768 1184, its sealed box 1088. */
const CODES: Record<string, string> = {
  'code 1, suite 1, whole keys': `${LINK}phone=1.${url(bytes(65))}.${url(bytes(65))}`,
  'code 2, suite 1, sealed secret': `${LINK}in=1.${url(bytes(8))}.${url(bytes(65))}.${url(bytes(65 + 12 + 32 + 16))}.${url(bytes(64))}`,
  'code 1, hybrid, whole keys': `${LINK}phone=2.${url(bytes(65 + 65 + 1952 + 1184))}`,
  'code 2, hybrid, sealed secret': `${LINK}in=2.${url(bytes(8))}.${url(bytes(32))}.${url(bytes(65 + 1088 + 12 + 32 + 16))}`,
  'code 1 or 2, any suite, hash and one-time room': `${LINK}pair=2.${url(bytes(32))}.${url(bytes(16))}`,
}

/** The code as camera pixels, `side` pixels across with its quiet zone, smoothed a little as a camera would. */
function picture(modules: boolean[][], side: number) {
  const n = modules.length, data = new Uint8ClampedArray(side * side * 4)
  const at = (x: number, y: number) => (modules[Math.min(n - 1, Math.floor((y * n) / side))][Math.min(n - 1, Math.floor((x * n) / side))] ? 20 : 235)
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      let sum = 0
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) sum += at(Math.max(0, Math.min(side - 1, x + dx)), Math.max(0, Math.min(side - 1, y + dy)))
      const value = sum / 5 + (Math.random() - 0.5) * 30
      data.set([value, value, value, 255], (y * side + x) * 4)
    }
  return { width: side, height: side, data }
}

it('measures', () => {
  for (const [name, text] of Object.entries(CODES)) {
    for (const ecc of ['low', 'medium'] as const) {
      let modules: boolean[][]
      try {
        modules = encodeQR(text, 'raw', { ecc, border: 4 })
      } catch (error) {
        console.log(`${name}: ${text.length} characters, ecc ${ecc}: doesn't fit in one code (${(error as Error).message})`)
        continue
      }
      const version = (modules.length - 8 - 17) / 4
      const reads = [0.9, 0.6, 0.4].map(share => {
        const side = Math.round(640 * share)
        try {
          return `${Math.round(share * 100)}%:${decodeQR(picture(modules, side)) === text ? 'read' : 'wrong'}`
        } catch {
          return `${Math.round(share * 100)}%:no`
        }
      })
      console.log(`${name}: ${text.length} characters, ecc ${ecc}: version ${version}, ${modules.length - 8} squares across; read with the code filling ${reads.join(' ')} of the picture`)
    }
  }
})
