import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const readProjectFile = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

describe('deployed security boundaries', () => {
  it('allows exactly what the app needs, directive by directive', () => {
    const policy = readProjectFile('index.html').match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)![1]
    const parts = policy.split(';').map(part => part.trim().split(/\s+/)).filter(([name]) => name)
    const directives = Object.fromEntries(parts.map(([name, ...sources]) => [name, sources]))
    // A browser follows the first of two directives with the same name.
    expect(Object.keys(directives)).toHaveLength(parts.length)
    const { 'connect-src': connect, ...others } = directives

    expect(others).toEqual({
      'default-src': ["'self'"],
      'script-src': ["'self'"],
      'style-src': ["'self'", "'unsafe-inline'"],
      // Commander art: src/core/security.ts lets through only pictures from this address. Plane cards are shown from this phone's own
      // copy (blob:), src/ui/plane-pictures.ts.
      'img-src': ["'self'", 'data:', 'blob:', 'https://cards.scryfall.io'],
      'font-src': ["'self'"],
      'manifest-src': ["'self'"],
      'worker-src': ["'self'"],
      'object-src': ["'none'"],
      'base-uri': ["'self'"],
      'form-action': ["'self'"],
    })
    // The commander search and Planechase's cards, the plane pictures kept on this phone, then the relays for sharing over Wi-Fi. That those are exactly the ones the app uses is checked in
    // src/sync/connection.test.ts.
    const relays = connect.filter(source => source.startsWith('wss:'))
    expect(connect.filter(source => !relays.includes(source))).toEqual(["'self'", 'https://api.scryfall.com', 'https://cards.scryfall.io'])
    expect(relays.length).toBeGreaterThan(0)
    for (const relay of relays) expect(relay).toMatch(/^wss:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/)
  })

  it('caches only the app itself and never replaces a running version unasked', () => {
    const worker = readProjectFile('offline/service-worker.js')

    expect(worker).toContain("origin !== worker.location.origin) return")
    expect(worker).not.toContain('cache.put')
    expect(worker.match(/skipWaiting/g)).toHaveLength(1)
    expect(worker).toContain("if (event.data === 'use-new-version') void worker.skipWaiting()")
  })
})
