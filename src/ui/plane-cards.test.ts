import { describe, expect, it } from 'vitest'
import { fetchPlanes, isStale, loadPlanes, PLANES_KEY, trim, WEEK_MS } from './plane-cards'

const fakeStorage = (items: Record<string, string> = {}) => ({ getItem: (key: string) => items[key] ?? null, setItem: (key: string, value: string) => { items[key] = value } })
// Made-up cards in Scryfall's shape; no network.
const scryfall = (name: string, set = 'opca') => ({
  object: 'card', id: `id-${name}`, name, type_line: 'Plane — Somewhere', oracle_text: `Whenever chaos ensues, ${name} does a thing.`, artist: 'Some Artist',
  set, image_uris: { normal: `https://cards.scryfall.io/normal/front/a/b/${name}.jpg?1`, large: 'x' }, prices: { usd: '1' },
})
const answer = (body: unknown, ok = true) => ({ ok, status: ok ? 200 : 503, json: async () => body }) as Response

describe('the plane cards kept on this phone', () => {
  it('asks Scryfall once, page after page, keeps the cards trimmed, and loads them back', async () => {
    const storage = fakeStorage()
    const asked: string[] = []
    const pages = [
      { data: [scryfall('Alpha'), scryfall('Beta', 'moc')], has_more: true, next_page: 'https://api.scryfall.com/cards/search?page=2' },
      { data: [scryfall('Gamma', 'who'), { name: 'Broken' }, scryfall('Delta', 'ohop')], has_more: false },
    ]
    const fetcher = (async (url: string) => (asked.push(url), answer(pages[asked.length - 1]))) as typeof fetch
    const kept = await fetchPlanes({ storage, fetcher, now: 1000, wait: async () => {} })
    expect(asked).toHaveLength(2)
    expect(decodeURIComponent(asked[0])).toContain('layout:planar (set:opca or set:who or set:moc)')
    expect(kept.cards.map(card => card.name)).toEqual(['Alpha', 'Beta', 'Gamma'])
    expect(kept.cards[0]).toEqual({ id: 'id-Alpha', name: 'Alpha', type: 'Plane — Somewhere', text: 'Whenever chaos ensues, Alpha does a thing.',
      artist: 'Some Artist', image: 'https://cards.scryfall.io/normal/front/a/b/Alpha.jpg?1', set: 'opca' })
    expect(loadPlanes(storage)).toEqual(kept)
  })

  it('keeps what it had when Scryfall fails, and follows no page outside Scryfall', async () => {
    const storage = fakeStorage({ [PLANES_KEY]: JSON.stringify({ cards: [trim(scryfall('Alpha'))], fetchedAt: 5 }) })
    const failing = (async () => answer({}, false)) as typeof fetch
    await expect(fetchPlanes({ storage, fetcher: failing })).rejects.toThrow()
    expect(loadPlanes(storage)?.fetchedAt).toBe(5)

    const asked: string[] = []
    const elsewhere = (async (url: string) => (asked.push(url), answer({ data: [scryfall('Beta')], has_more: true, next_page: 'https://example.com/more' }))) as typeof fetch
    await fetchPlanes({ storage, fetcher: elsewhere, wait: async () => {} })
    expect(asked).toHaveLength(1)
  })

  it('takes only pictures from Scryfall', () => {
    expect(trim({ ...scryfall('Alpha'), image_uris: { normal: 'https://example.com/a.jpg' } })).toBeNull()
    expect(trim({ ...scryfall('Alpha'), oracle_text: '' })?.text).toBe('')
  })

  it('reads nothing from a broken list', () => {
    expect(loadPlanes(fakeStorage({ [PLANES_KEY]: '{' }))).toBeNull()
    expect(loadPlanes(fakeStorage({ [PLANES_KEY]: JSON.stringify({ cards: [{ name: 'Alpha' }], fetchedAt: 5 }) }))).toBeNull()
    expect(loadPlanes(fakeStorage())).toBeNull()
  })

  it('asks again once the list is a week old', () => {
    expect(isStale(null)).toBe(true)
    expect(isStale({ cards: [], fetchedAt: 0 }, WEEK_MS - 1)).toBe(false)
    expect(isStale({ cards: [], fetchedAt: 0 }, WEEK_MS)).toBe(true)
  })
})
