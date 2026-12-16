import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearScryfallCache,
  fetchCardByExactName,
  searchCommanders,
  searchSecondaryCommander,
  secondaryKindFor,
} from './scryfall'

const card = {
  name: 'Wilson, Refined Grizzly',
  oracle_text: 'Choose a Background',
  type_line: 'Legendary Creature — Bear Warrior',
  image_uris: { art_crop: 'https://cards.scryfall.io/art_crop/front/a/b/wilson.jpg' },
}

const art = (name: string) => ({ art_crop: `https://cards.scryfall.io/art_crop/front/a/b/${name}.jpg` })
const found = (data: unknown[]) => vi.fn().mockResolvedValue(new Response(JSON.stringify({ data })))

/** Commanders as Scryfall had them on 2026-12-16: the oracle text, type line and keywords that tell how a card partners. */
const PARTNERS = [
  {
    name: 'Toothy, Imaginary Friend',
    type_line: 'Legendary Creature — Illusion',
    oracle_text: 'Partner with Pir, Imaginative Rascal (When this creature enters, target player may put Pir into their hand from their library, then shuffle.)\nWhenever you draw a card, put a +1/+1 counter on Toothy.\nWhen Toothy leaves the battlefield, draw a card for each +1/+1 counter on it.',
    keywords: ['Partner with', 'Partner'],
    expected: { partnerMode: 'partner-with', partnerWithName: 'Pir, Imaginative Rascal' },
  },
  {
    name: 'Thrasios, Triton Hero',
    type_line: 'Legendary Creature — Merfolk Wizard',
    oracle_text: "{4}: Scry 1, then reveal the top card of your library. If it's a land card, put it onto the battlefield tapped. Otherwise, draw a card.\nPartner (You can have two commanders if both have partner.)",
    keywords: ['Partner', 'Scry'],
    expected: { partnerMode: 'partner', partnerWithName: null },
  },
  {
    name: 'Bjorna, Nightfall Alchemist',
    type_line: 'Legendary Creature — Human',
    oracle_text: '{T}, Sacrifice an artifact: Bjorna, Nightfall Alchemist deals 1 damage to target creature. Goad that creature. (Until your next turn, that creature attacks each combat if able and attacks a player other than you if able.)\nPartner—Friends forever (You can have two commanders if both have this ability.)',
    keywords: ['Goad', 'Partner'],
    expected: { partnerMode: 'friends-forever', partnerWithName: null },
  },
  {
    name: 'Clara Oswald',
    type_line: 'Legendary Creature — Human Advisor',
    oracle_text: "Impossible Girl — If Clara Oswald is your commander, choose a color before the game begins. Clara Oswald is the chosen color.\nIf a triggered ability of a Doctor you control triggers, that ability triggers an additional time.\nDoctor's companion (You can have two commanders if the other is the Doctor.)",
    keywords: ['Impossible Girl', "Doctor's companion"],
    expected: { partnerMode: 'doctors-companion', partnerWithName: null },
  },
  {
    name: 'The Tenth Doctor',
    type_line: 'Legendary Creature — Time Lord Doctor',
    oracle_text: "Allons-y! — Whenever you attack, exile cards from the top of your library until you exile a nonland card. Put three time counters on it. If it doesn't have suspend, it gains suspend.\nTimey-Wimey — {7}: Time travel three times. Activate only as a sorcery. (For each suspended card you own and each permanent you control with a time counter on it, you may add or remove a time counter. Then do it two more times.)",
    keywords: ['Allons-y!', 'Time Travel', 'Timey-Wimey'],
    expected: { partnerMode: 'time-lord-doctor', partnerWithName: null },
  },
]

describe('Scryfall client', () => {
  beforeEach(() => clearScryfallCache())
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it.each(PARTNERS)('tells how $name partners', async ({ expected, ...partner }) => {
    vi.stubGlobal('fetch', found([{ ...partner, image_uris: art('x') }]))
    expect(await searchCommanders(partner.name)).toEqual([{ name: partner.name, imageUrl: art('x').art_crop, ...expected }])
  })

  it('takes the picture of the front face of a card with two', async () => {
    vi.stubGlobal('fetch', found([{ name: 'Esika, God of the Tree // The Prismatic Bridge', card_faces: [{ image_uris: art('front') }, { image_uris: art('back') }] }]))
    expect((await searchCommanders('esika'))[0]).toMatchObject({ imageUrl: art('front').art_crop, partnerMode: null })
  })

  it.each([
    ['background', 'type:background agent'],
    ['time-lord-doctor', 't:"Time Lord Doctor" agent'],
    ['doctors-companion', `o:"Doctor's companion" agent`],
    ['partner', 'is:commander keyword:partner agent'],
    ['friends-forever', 'is:commander o:"friends forever" agent'],
  ] as const)('searches a second commander for %s', async (kind, query) => {
    const fetchMock = found([card])
    vi.stubGlobal('fetch', fetchMock)
    await searchSecondaryCommander(kind, ' agent ')
    expect(new URL(fetchMock.mock.calls[0][0]).searchParams.get('q')).toBe(query)
  })

  it('does not search for a second commander without a name', async () => {
    const fetchMock = found([card])
    vi.stubGlobal('fetch', fetchMock)
    await expect(searchSecondaryCommander('partner', '  ')).resolves.toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('looks a name up exactly as it is written', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(card)))
    vi.stubGlobal('fetch', fetchMock)
    await fetchCardByExactName('Pir, Imaginative Rascal & Co?')
    expect(new URL(fetchMock.mock.calls[0][0]).searchParams.get('exact')).toBe('Pir, Imaginative Rascal & Co?')
  })

  it('gives up after 8 seconds, and when the search is no longer wanted', async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn((_: string, init: RequestInit) => new Promise<Response>((_, reject) => init.signal!.addEventListener('abort', () => reject(new Error('aborted')))))
    vi.stubGlobal('fetch', fetchMock)

    const slow = searchCommanders('slow')
    const failed = expect(slow).rejects.toThrow('aborted')
    vi.advanceTimersByTime(7_999)
    expect(fetchMock.mock.calls[0][1].signal!.aborted).toBe(false)
    vi.advanceTimersByTime(1)
    await failed

    const unwanted = new AbortController()
    const search = searchCommanders('unwanted', unwanted.signal)
    unwanted.abort()
    await expect(search).rejects.toThrow('aborted')
    expect(fetchMock.mock.calls[1][1].signal!.aborted).toBe(true)
  })

  it('keeps the latest 40 searches', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ data: [card] })))
    vi.stubGlobal('fetch', fetchMock)
    for (let i = 0; i <= 40; i++) await searchCommanders(`name ${i}`)
    expect(fetchMock).toHaveBeenCalledTimes(41)
    await searchCommanders('name 2')
    expect(fetchMock).toHaveBeenCalledTimes(41)
    await searchCommanders('name 0')
    expect(fetchMock).toHaveBeenCalledTimes(42)
  })

  it('adds commander legality, validates results, caps output, and caches searches', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: [...Array(14)].map((_, index) => ({ ...card, name: `Card ${index}` })) }))
    )
    vi.stubGlobal('fetch', fetchMock)

    const first = await searchCommanders('wilson')
    const second = await searchCommanders('wilson')

    expect(first).toHaveLength(12)
    expect(first[0].partnerMode).toBe('background')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toContain('is%3Acommander%20wilson')
    expect(second).toEqual(first)
  })

  it('filters cards with untrusted artwork URLs', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ data: [{ ...card, image_uris: { art_crop: 'https://example.com/card.jpg' } }] }))
      )
    )

    await expect(searchCommanders('wilson')).resolves.toEqual([])
  })

  it('does not retry rate-limit failures', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 429 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(searchCommanders('wilson')).rejects.toThrow('status 429')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('rejects malformed responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: {} }))))

    await expect(searchCommanders('wilson')).rejects.toThrow('invalid search response')
  })

  it('uses the compatible secondary filter', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: [card] })))
    vi.stubGlobal('fetch', fetchMock)

    await searchSecondaryCommander('background', 'agent')
    expect(fetchMock.mock.calls[0][0]).toContain('type%3Abackground%20agent')
    expect(secondaryKindFor('background')).toBe('background')
    expect(secondaryKindFor('time-lord-doctor')).toBe('doctors-companion')
    expect(secondaryKindFor('doctors-companion')).toBe('time-lord-doctor')
    expect(secondaryKindFor('partner')).toBe('partner')
    expect(secondaryKindFor('friends-forever')).toBe('friends-forever')
    expect(secondaryKindFor('partner-with')).toBeNull()
  })

  it('treats missing searches as empty results', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 404 })))

    await expect(searchCommanders('missing')).resolves.toEqual([])
    await expect(searchCommanders('   ')).resolves.toEqual([])
  })

  it('handles exact-name misses and valid partner cards', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('{}', { status: 404 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(card)))
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchCardByExactName('Missing')).resolves.toBeNull()
    await expect(fetchCardByExactName('Wilson, Refined Grizzly')).resolves.toMatchObject({
      name: 'Wilson, Refined Grizzly',
      partnerMode: 'background',
    })
  })

  it('rejects malformed exact-name responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ name: 42 }))))

    await expect(fetchCardByExactName('Malformed')).rejects.toThrow('invalid card response')
  })
})
