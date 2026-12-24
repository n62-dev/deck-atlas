import { describe, expect, it, vi } from 'vitest'
import { ART_KEY, lookUpArt } from './card-art'

const art = (id: string) => `https://cards.scryfall.io/art_crop/front/a/b/${id}.jpg?1`

function memory(start: Record<string, string> = {}) {
  const items = new Map(Object.entries(start))
  return { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value), items }
}

/** Scryfall's collection endpoint, answering from `cards`; the names asked for are in `asked`. */
function scryfall(cards: object[]) {
  const asked: string[][] = []
  const fetcher = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
    const names = (JSON.parse(String(init?.body)).identifiers as { name: string }[]).map(id => id.name)
    asked.push(names)
    return new Response(JSON.stringify({ data: cards, not_found: [] }))
  })
  return { fetcher: fetcher as unknown as typeof fetch, asked }
}

describe('lookUpArt', () => {
  it('asks for a whole table at once, by name, and keeps what it found', async () => {
    const storage = memory()
    const { fetcher, asked } = scryfall([
      { name: 'Wilson, Refined Grizzly', artist: 'Ilse Gort', image_uris: { art_crop: art('wilson') } },
      { name: 'Agent of the Shadow Thieves', artist: 'Someone', image_uris: { art_crop: art('agent') } },
    ])

    const found = await lookUpArt(['Wilson, Refined Grizzly', 'agent of the shadow thieves', 'Wilson, Refined Grizzly'], { storage, fetcher })

    expect(asked).toEqual([['wilson, refined grizzly', 'agent of the shadow thieves']])
    expect(found).toEqual({
      'Wilson, Refined Grizzly': { url: art('wilson'), artist: 'Ilse Gort' },
      'agent of the shadow thieves': { url: art('agent'), artist: 'Someone' },
    })
    expect(JSON.parse(storage.items.get(ART_KEY)!)['wilson, refined grizzly']).toEqual({ url: art('wilson'), artist: 'Ilse Gort' })
  })

  it('asks no more for what it has kept, or for what Scryfall did not know', async () => {
    const storage = memory({ [ART_KEY]: JSON.stringify({ kept: { url: art('kept'), artist: 'A' } }) })
    const first = scryfall([])
    expect(await lookUpArt(['Kept', 'Typo Commander'], { storage, fetcher: first.fetcher })).toEqual({ Kept: { url: art('kept'), artist: 'A' } })
    expect(first.asked).toEqual([['typo commander']])

    const second = scryfall([])
    await lookUpArt(['Kept', 'Typo Commander'], { storage, fetcher: second.fetcher })
    expect(second.asked).toEqual([])
  })

  it('takes the front face of a card with two, by either name', async () => {
    const { fetcher } = scryfall([{
      name: 'Esika, God of the Tree // The Prismatic Bridge',
     
      card_faces: [
        { name: 'Esika, God of the Tree', artist: 'Johannes Voss', image_uris: { art_crop: art('front') } },
        { name: 'The Prismatic Bridge', artist: 'Johannes Voss', image_uris: { art_crop: art('back') } },
      ],
    }])
    const found = await lookUpArt(['Esika, God of the Tree', 'The Prismatic Bridge'], { storage: memory(), fetcher })
    expect(found['Esika, God of the Tree']).toEqual({ url: art('front'), artist: 'Johannes Voss' })
    expect(found['The Prismatic Bridge']).toEqual({ url: art('front'), artist: 'Johannes Voss' })
  })

  it('asks for a card with two faces by its front, as Scryfall finds it only so, and gives the front picture', async () => {
    // Scryfall's answer for "Urabrask" (checked 2026-12-18): no picture of the card's own, one on each face.
    const { fetcher, asked } = scryfall([{
      name: 'Urabrask // The Great Work',
      artist: 'Campbell White',
      card_faces: [
        { name: 'Urabrask', artist: 'Campbell White', image_uris: { art_crop: art('urabrask') } },
        { name: 'The Great Work', artist: 'Campbell White', image_uris: { art_crop: art('work') } },
      ],
    }])
    const found = await lookUpArt(['Urabrask // The Great Work', 'Tobin Commander'], { storage: memory(), fetcher })
    expect(asked).toEqual([['urabrask', 'tobin commander']])
    expect(found).toEqual({ 'Urabrask // The Great Work': { url: art('urabrask'), artist: 'Campbell White' } })
  })

  it('takes pictures only from Scryfall, and only with an artist', async () => {
    const { fetcher } = scryfall([
      { name: 'Elsewhere', artist: 'A', image_uris: { art_crop: 'https://example.com/a.jpg' } },
      { name: 'Plain Http', artist: 'A', image_uris: { art_crop: 'http://cards.scryfall.io/a.jpg' } },
      { name: 'Nobody Painted', image_uris: { art_crop: art('nobody') } },
    ])
    expect(await lookUpArt(['Elsewhere', 'Plain Http', 'Nobody Painted'], { storage: memory(), fetcher })).toEqual({})
  })

  it('asks in parts of 75 names', async () => {
    const { fetcher, asked } = scryfall([])
    await lookUpArt(Array.from({ length: 80 }, (_, i) => `Many ${i}`), { storage: memory(), fetcher })
    expect(asked.map(names => names.length)).toEqual([75, 5])
  })

  it('offline, or when Scryfall fails, gives what it has and asks again next time', async () => {
    const storage = memory({ [ART_KEY]: JSON.stringify({ kept: { url: art('kept'), artist: 'A' } }) })
    const failing = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    expect(await lookUpArt(['Kept', 'Later'], { storage, fetcher: failing })).toEqual({ Kept: { url: art('kept'), artist: 'A' } })

    const busy = vi.fn().mockResolvedValue(new Response('{}', { status: 503 }))
    expect(await lookUpArt(['Later'], { storage, fetcher: busy })).toEqual({})

    const { fetcher, asked } = scryfall([{ name: 'Later', artist: 'B', image_uris: { art_crop: art('later') } }])
    expect(await lookUpArt(['Later'], { storage, fetcher })).toEqual({ Later: { url: art('later'), artist: 'B' } })
    expect(asked).toEqual([['later']])
  })

  it('is quiet for a minute after "too many requests", then asks again', async () => {
    // Long ago, so that the quiet minute is over for the tests after this one.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2020-01-01') })
    try {
      const storage = memory()
      await lookUpArt(['Crowded'], { storage, fetcher: vi.fn().mockResolvedValue(new Response('{}', { status: 429 })) })
      const { fetcher, asked } = scryfall([{ name: 'Crowded', artist: 'B', image_uris: { art_crop: art('crowded') } }])
      expect(await lookUpArt(['Crowded'], { storage, fetcher })).toEqual({})
      expect(asked).toEqual([])
      vi.setSystemTime(Date.now() + 60_000)
      expect(await lookUpArt(['Crowded'], { storage, fetcher })).toEqual({ Crowded: { url: art('crowded'), artist: 'B' } })
    } finally {
      vi.useRealTimers()
    }
  })

  it('asks once for a name that two lists want at the same time, and both get it', async () => {
    const storage = memory()
    const card = (name: string) => ({ name, artist: 'A', image_uris: { art_crop: art(name) } })
    const { fetcher, asked } = scryfall(['Shared', 'Other'].map(card))
    const [first, second] = await Promise.all([lookUpArt(['Shared'], { storage, fetcher }), lookUpArt(['Shared', 'Other'], { storage, fetcher })])
    expect(asked).toEqual([['shared'], ['other']])
    expect([Object.keys(first), Object.keys(second)]).toEqual([['Shared'], ['Shared', 'Other']])
  })

  it('knows the card in the answer when Scryfall spells the name its own way', async () => {
    const { fetcher } = scryfall([{ name: "Lim-D\u00fbl's Made-up Cousin", artist: 'A', image_uris: { art_crop: art('lim') } }])
    expect(Object.keys(await lookUpArt(['Lim-Dul\u2019s Made-up Cousin'], { storage: memory(), fetcher }))).toEqual(['Lim-Dul\u2019s Made-up Cousin'])
  })

  it('keeps what another lookup found while it waited', async () => {
    const storage = memory()
    const card = (name: string) => ({ name, artist: 'A', image_uris: { art_crop: art(name) } })
    // A deck's page asks for its commander and waits for Scryfall; meanwhile the list asks for three and gets them.
    let answer!: (response: Response) => void
    const slow = vi.fn(() => new Promise<Response>(resolve => (answer = resolve)))
    const page = lookUpArt(['Slow Commander'], { storage, fetcher: slow as unknown as typeof fetch })
    await lookUpArt(['One', 'Two', 'Three'], { storage, fetcher: scryfall(['One', 'Two', 'Three'].map(card)).fetcher })
    answer(new Response(JSON.stringify({ data: [card('Slow Commander')] })))
    await page
    expect(Object.keys(JSON.parse(storage.items.get(ART_KEY)!)).sort()).toEqual(['one', 'slow commander', 'three', 'two'])
  })

  it('does not ask when the phone knows it is offline', async () => {
    vi.stubGlobal('navigator', { onLine: false })
    try {
      const { fetcher, asked } = scryfall([])
      expect(await lookUpArt(['Offline Commander'], { storage: memory(), fetcher })).toEqual({})
      expect(asked).toEqual([])
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('starts afresh when what it kept is broken', async () => {
    const { fetcher } = scryfall([{ name: 'Fresh', artist: 'C', image_uris: { art_crop: art('fresh') } }])
    expect(await lookUpArt(['Fresh'], { storage: memory({ [ART_KEY]: '{oops' }), fetcher })).toEqual({ Fresh: { url: art('fresh'), artist: 'C' } })
  })

  it('reads what earlier versions kept, with or without colours, and asks nothing for it', async () => {
    const storage = memory({
      [ART_KEY]: JSON.stringify({ old: { url: art('old'), artist: 'A' }, coloured: { url: art('coloured'), artist: 'B', colors: 'WU' } }),
    })
    const { fetcher, asked } = scryfall([])
    expect(await lookUpArt(['Old', 'Coloured'], { storage, fetcher })).toEqual({
      Old: { url: art('old'), artist: 'A' },
      Coloured: { url: art('coloured'), artist: 'B' },
    })
    expect(asked).toEqual([])
  })
})
