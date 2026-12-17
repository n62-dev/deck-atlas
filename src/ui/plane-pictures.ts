/**
 * The plane cards' pictures, kept on this phone in a cache of their own (the Cache Storage API, not the service worker's): each one once it
 * was shown, or all of them with Settings' Download planes (about 9 MB for the Anthology). Remove pictures empties it. Without a connection a
 * picture that isn't kept is missing, and the window shows the card's text (docs/game-modes-research.md, "An offline-first approach").
 */

export const PICTURES_CACHE = 'deck-atlas-planes'

const open = (): Promise<Cache> | null => (globalThis.caches ? caches.open(PICTURES_CACHE) : null)
const online = () => globalThis.navigator?.onLine !== false

/** Fetches a picture into the cache. Returns whether it is kept now. */
export async function keepPicture(url: string): Promise<boolean> {
  const cache = await open()
  if (!cache) return false
  if (await cache.match(url)) return true
  if (!online()) return false
  try {
    const response = await fetch(url, { mode: 'cors', signal: AbortSignal.timeout(15_000) })
    if (!response.ok) return false
    await cache.put(url, response)
    return true
  } catch {
    return false
  }
}

/**
 * The picture to show: a local address of the kept copy, fetched and kept first if it is missing and the phone is online. Null if it can't be
 * had. Whoever shows it lets the address go (`URL.revokeObjectURL`) once it is gone.
 */
export async function pictureOf(url: string): Promise<string | null> {
  try {
    const cache = await open()
    if (!cache) return online() ? url : null
    if (!(await cache.match(url)) && !(await keepPicture(url))) return null
    const kept = await cache.match(url)
    return kept ? URL.createObjectURL(await kept.blob()) : null
  } catch {
    return null
  }
}

/** The addresses of the pictures kept. */
export async function keptPictures(): Promise<Set<string>> {
  try {
    const cache = await open()
    return new Set(cache ? (await cache.keys()).map(request => request.url) : [])
  } catch {
    return new Set()
  }
}

export async function removePictures(): Promise<void> {
  try {
    await globalThis.caches?.delete(PICTURES_CACHE)
  } catch {
    // Nothing to remove.
  }
}
