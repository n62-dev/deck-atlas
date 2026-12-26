import { createContext, runInContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { fillIn, readTemplate } from '../offline/vite-plugin.js'

/*
 * The real worker (offline/service-worker.js), run with a made-up browser round it: what it stores, deletes and answers (build-5). In a real browser: e2e/pwa.spec.ts.
 */
const SCOPE = 'https://atlas.example/folder/'
type Listener = (event: Record<string, unknown>) => void

function start(files: Record<string, string>) {
  const listeners = new Map<string, Listener>()
  /** The caches by name, each with its answers by address. */
  const stored = new Map<string, Map<string, string>>()
  const asked: { url: string; cache: string | undefined; integrity: string | undefined }[] = []
  const network: string[] = []
  const calls = { skipWaiting: 0, claim: 0 }
  class Request {
    url: string
    method = 'GET'
    mode = 'cors'
    options: { cache?: string; integrity?: string }
    constructor(url: string, options: { cache?: string; integrity?: string } = {}) {
      this.url = new URL(url, SCOPE).href
      this.options = options
    }
  }
  const caches = {
    open: async (name: string) => {
      const cache = stored.get(name) ?? new Map<string, string>()
      stored.set(name, cache)
      return {
        addAll: async (requests: Request[]) => {
          for (const { url, options } of requests) asked.push({ url, cache: options.cache, integrity: options.integrity })
          for (const { url } of requests) cache.set(url, `kept ${url}`)
        },
        match: async (request: Request, { ignoreSearch = false } = {}) => cache.get(ignoreSearch ? request.url.split('?')[0] : request.url),
      }
    },
    keys: async () => [...stored.keys()],
    delete: async (name: string) => stored.delete(name),
  }
  const self = {
    registration: { scope: SCOPE }, location: new URL(SCOPE),
    addEventListener: (kind: string, listener: Listener) => listeners.set(kind, listener),
    skipWaiting: async () => void calls.skipWaiting++,
    clients: { claim: async () => void calls.claim++ },
  }
  const fetch = async (request: Request) => (network.push(request.url), `network ${request.url}`)
  const code = fillIn(readTemplate(), Object.entries(files).map(([name, content]) => ({ name, content: Buffer.from(content) })))
  runInContext(code, createContext({ self, caches, fetch, Request, URL }))

  /** Sends the worker an event and waits for what it does; what it answers a request with, or undefined if it leaves it to the browser. */
  async function send(kind: string, event: Record<string, unknown> = {}): Promise<unknown> {
    let work: unknown
    listeners.get(kind)!({ ...event, waitUntil: (promise: unknown) => (work = promise), respondWith: (promise: unknown) => (work = promise) })
    return work
  }
  const get = (url: string, more: Partial<Request> = {}) => send('fetch', { request: Object.assign(new Request(url), more) })
  return { send, get, stored, asked, network, calls }
}

describe('the service worker', () => {
  it('downloads every file fresh and checked by its SHA-256, and waits: it takes over only when told', async () => {
    const worker = start({ 'index.html': '1', 'assets/a.js': '2' })
    await worker.send('install')
    expect(worker.asked).toEqual([
      { url: SCOPE, cache: 'reload', integrity: expect.stringMatching(/^sha256-/) },
      { url: `${SCOPE}assets/a.js`, cache: 'reload', integrity: expect.stringMatching(/^sha256-/) },
    ])
    await worker.send('activate')
    await worker.send('message', { data: 'something else' })
    expect(worker.calls).toEqual({ skipWaiting: 0, claim: 0 })
    await worker.send('message', { data: 'use-new-version' })
    expect(worker.calls).toEqual({ skipWaiting: 1, claim: 0 })
  })

  it('deletes its own older versions as it takes over, and nothing else', async () => {
    const worker = start({ 'index.html': '1' })
    const others = ['deck-atlas https://atlas.example/other/ 1', 'plane-pictures']
    for (const name of [`deck-atlas ${SCOPE} older`, ...others]) worker.stored.set(name, new Map())
    await worker.send('install')
    await worker.send('activate')
    const names = [...worker.stored.keys()]
    expect(names).toHaveLength(3)
    expect(names).toEqual(expect.arrayContaining(others))
    expect(names).not.toContain(`deck-atlas ${SCOPE} older`)
  })

  it('answers with the kept files first, asks the network for the rest and keeps nothing of it', async () => {
    const worker = start({ 'index.html': '1', 'assets/a.js': '2' })
    await worker.send('install')
    expect(await worker.get('assets/a.js')).toBe(`kept ${SCOPE}assets/a.js`)
    // A page's address may carry more, as a joining link does; a file's must be exact.
    expect(await worker.get('./?from=link', { mode: 'navigate' })).toBe(`kept ${SCOPE}`)
    expect(worker.network).toEqual([])
    expect(await worker.get('assets/a.js?other')).toBe(`network ${SCOPE}assets/a.js?other`)
    expect(await worker.get('assets/new.js')).toBe(`network ${SCOPE}assets/new.js`)
    expect([...worker.stored.values()].map(cache => cache.size)).toEqual([2])
  })

  it('leaves other addresses and anything but GET to the browser', async () => {
    const worker = start({ 'index.html': '1' })
    await worker.send('install')
    expect(await worker.get('https://api.scryfall.com/cards')).toBeUndefined()
    expect(await worker.get('./', { method: 'POST' })).toBeUndefined()
    expect(worker.network).toEqual([])
  })
})
