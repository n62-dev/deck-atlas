import { normalizeScryfallImageUrl } from '../core/security'

/**
 * Commander art from Scryfall, for the tiles and the Atlas. Every phone looks it up for itself and keeps what it found in its own
 * storage; nothing of it is stored with a deck or shared. The pictures themselves stay in the browser's cache (Scryfall lets it keep them for
 * a year), not in the service worker. Without a connection, or if Scryfall doesn't answer, there is simply no picture.
 */

/** A commander's picture (Scryfall's art crop) and who painted it. */
export interface CardArt {
  url: string
  artist: string
}

export const ART_KEY = 'deck-atlas-card-art'
const COLLECTION = 'https://api.scryfall.com/cards/collection'
/** Scryfall takes at most 75 cards in one request. */
const PER_REQUEST = 75
const TIMEOUT_MS = 8_000

/** Names Scryfall didn't know, so that they aren't asked for again until the app starts anew. */
const unknown = new Set<string>()

interface Face {
  name?: unknown
  artist?: unknown
  image_uris?: { art_crop?: unknown }
}
interface Card extends Face {
  card_faces?: Face[]
}

const keyOf = (name: string) => name.trim().toLowerCase()
/** To find a card in the answer: Scryfall answers with its own spelling ("Lim-Dûl") of a name typed without the accents or the punctuation. */
const plain = (name: string) => name.normalize('NFD').replace(/[^\p{L}\p{N}/]/gu, '').toLowerCase()

class TooMany extends Error {}

function artOf(card: Card): CardArt | null {
  const front = card.card_faces?.[0]
  const url = card.image_uris?.art_crop ?? front?.image_uris?.art_crop
  const artist = card.artist ?? front?.artist
  const checked = normalizeScryfallImageUrl(url)
  return checked && typeof artist === 'string' ? { url: checked, artist: artist.slice(0, 200) } : null
}

function load(storage: Pick<Storage, 'getItem'>): Record<string, CardArt> {
  try {
    const kept: unknown = JSON.parse(storage.getItem(ART_KEY) ?? '{}')
    return typeof kept === 'object' && kept !== null && !Array.isArray(kept) ? (kept as Record<string, CardArt>) : {}
  } catch {
    return {}
  }
}

/**
 * Asks Scryfall for up to 75 names at once. A card answers to its full name and to the name of each of its faces. Scryfall finds a card
 * with two faces only by a face's name, not by "Urabrask // The Great Work", which is how the deck keeps it: it is asked for by the front.
 */
async function ask(names: string[], fetcher: typeof fetch): Promise<Map<string, CardArt>> {
  const response = await fetcher(COLLECTION, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ identifiers: names.map(name => ({ name: name.split(' // ')[0] })) }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (response.status === 429) throw new TooMany()
  if (!response.ok) throw new Error(`Scryfall answered ${response.status}`)
  const payload: unknown = await response.json()
  const cards = typeof payload === 'object' && payload !== null && 'data' in payload && Array.isArray(payload.data) ? (payload.data as Card[]) : []
  const found = new Map<string, CardArt>()
  for (const card of cards) {
    if (typeof card !== 'object' || card === null) continue
    const art = artOf(card)
    if (!art) continue
    for (const name of [card.name, ...(card.card_faces ?? []).map(face => face.name)]) {
      if (typeof name === 'string') found.set(plain(name), art)
    }
  }
  return found
}

interface Options {
  storage?: Pick<Storage, 'getItem' | 'setItem'>
  fetcher?: typeof fetch
}

/** The names being asked for now, each with the answer that will have it: the same name on another screen, or in a list that changed meanwhile, waits for that one. */
const asking = new Map<string, Promise<Record<string, CardArt>>>()
/** After "too many requests" nothing is asked until then. */
let quietUntil = 0
const QUIET_MS = 60_000

/** Asks for these keys, 75 at a time, and keeps what comes. Never a throw: without an answer they are missing, and are asked for again next time. */
async function askAndKeep(keys: string[], storage: NonNullable<Options['storage']>, fetcher: typeof fetch): Promise<Record<string, CardArt>> {
  const got: Record<string, CardArt> = {}
  try {
    for (let start = 0; start < keys.length; start += PER_REQUEST) {
      const asked = keys.slice(start, start + PER_REQUEST)
      const found = await ask(asked, fetcher)
      for (const key of asked) {
        const art = found.get(plain(key))
        if (art) got[key] = art
        else unknown.add(key)
      }
    }
  } catch (error) {
    // Offline, too slow or a bad answer: no picture this time.
    if (error instanceof TooMany) quietUntil = Date.now() + QUIET_MS
  }
  try {
    // Another lookup may have kept pictures while this one waited for Scryfall: add to what is stored now.
    storage.setItem(ART_KEY, JSON.stringify({ ...load(storage), ...got }))
  } catch {
    // The storage is full: the pictures are looked up again next time.
  }
  return got
}

/**
 * The art of these commanders, by the names as given. What this phone found before comes from its storage; the rest is asked for in as few
 * requests as Scryfall allows (one for a whole table) and kept. Names Scryfall doesn't know, or that can't be asked for now, are missing.
 */
export async function lookUpArt(names: string[], { storage = localStorage, fetcher = fetch }: Options = {}): Promise<Record<string, CardArt>> {
  const kept = load(storage)
  const missing = [...new Set(names.map(keyOf))].filter(key => key && !kept[key] && !unknown.has(key))
  const fresh = missing.filter(key => !asking.has(key))
  if (fresh.length > 0 && globalThis.navigator?.onLine !== false && Date.now() >= quietUntil) {
    const answer = askAndKeep(fresh, storage, fetcher).finally(() => fresh.forEach(key => asking.delete(key)))
    for (const key of fresh) asking.set(key, answer)
  }
  Object.assign(kept, ...(await Promise.all(new Set(missing.flatMap(key => asking.get(key) ?? [])))))

  // Only the picture and the artist: what step 6f kept also has the colours, which nothing uses any more.
  return Object.fromEntries(names.flatMap(name => (kept[keyOf(name)] ? [[name, { url: kept[keyOf(name)].url, artist: kept[keyOf(name)].artist }]] : [])))
}
