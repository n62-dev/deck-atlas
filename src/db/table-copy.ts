import { Dexie, type Table } from 'dexie'
import { db } from './database'
import { clearRunningGame, keyOf, RUNNING_GAME_KEY, saveRunningGame, savedAt, writtenGame, type SavedGame } from './running-game'

/**
 * A second copy of the running game, for a browser that is stopped by force. Chrome writes `localStorage` to the disk late, up to a minute after the change, so a force stop
 * took the latest changes at the table with it (emulator test, 2026-12-24); what is in IndexedDB is written at once. `localStorage` stays the one the app reads and the other
 * window hears about; the copy only counts at the app's start, where it is newer. A game that was saved or discarded leaves a row without a game, so that it doesn't come back.
 * In a database of its own: no group's data, and no group's database changes its version for it.
 */
interface Copy {
  /** The key of the running game in `localStorage`, which names the group. */
  key: string
  /** When it changed; of two, the later one counts. */
  at: number
  /** The text as in `localStorage`; null once the game is over or discarded. */
  text: string | null
}

const copies = new Dexie('deck-atlas-table') as Dexie & { games: Table<Copy, string> }
copies.version(1).stores({ games: 'key' })

const ours = () => keyOf(RUNNING_GAME_KEY)
/** The kept game's text; null without one, or where the browser blocks storage. */
function here(): string | null {
  try {
    return localStorage.getItem(ours())
  } catch {
    return null
  }
}
/** After everything this window wrote or took over, also when the clock was set back. */
let latest = 0
const nextAt = () => (latest = Math.max(Date.now(), latest + 1, savedAt() + 1))

/** Without the copy a force stop can cost the latest changes, as before; the game goes on. */
async function put(copy: Copy): Promise<void> {
  try {
    await copies.transaction('rw', copies.games, async () => {
      const old = await copies.games.get(copy.key)
      if (!old || old.at < copy.at) await copies.games.put(copy)
    })
  } catch (error) {
    console.warn('The running game has no second copy', error)
  }
}

/** Keeps the running game, in both places. The same game again writes nothing: the app's other window would hear of it and write it again in turn. */
export async function keepRunningGame(game: SavedGame): Promise<void> {
  if (here() === writtenGame(game, savedAt())) return
  const at = nextAt()
  saveRunningGame(game, localStorage, at)
  await put({ key: ours(), at, text: writtenGame(game, at) })
}

/** The game is saved or discarded: it goes from both places. */
export async function endRunningGame(): Promise<void> {
  const at = nextAt()
  clearRunningGame()
  await put({ key: ours(), at, text: null })
}

/**
 * At the app's start: brings `localStorage` up to the copy if that is newer, and says whether it did. A game without a time, kept by an older version, is left as it is.
 * It waits a second at the most, so that a database that doesn't answer never keeps the table closed.
 */
export async function takeNewerCopy(wait = 1000): Promise<boolean> {
  const copy = await Promise.race([copies.games.get(ours()).catch(() => undefined), new Promise<undefined>(resolve => setTimeout(resolve, wait))])
  if (!copy) return false
  latest = Math.max(latest, copy.at)
  if (here() === null ? copy.text === null : savedAt() === 0 || savedAt() >= copy.at) return false
  if (copy.text === null) clearRunningGame()
  else localStorage.setItem(ours(), copy.text)
  return true
}

/** The group is left: nothing of its table stays. */
export async function forgetCopy(database = db.name): Promise<void> {
  await copies.games.delete(keyOf(RUNNING_GAME_KEY, database)).catch(() => {})
}
