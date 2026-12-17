/**
 * Storage protection (build-7). Without it a browser may delete this phone's database when space runs out; with it, only the person can.
 * Browsers decide by themselves (Chrome and Safari: for an installed app, for example) or ask the person (Firefox), so the app asks at moments
 * the person has just done something for the group: joining or starting it, opening a file, after a game. The browser remembers the answer.
 */

type Manager = Pick<StorageManager, 'persist' | 'persisted'>

const browser = (): Partial<Manager> | undefined => globalThis.navigator?.storage

/** Whether the browser keeps the data; null where it can't say. Never asks. */
export async function isKept(storage = browser()): Promise<boolean | null> {
  try {
    return (await storage?.persisted?.()) ?? null
  } catch {
    return null
  }
}

let asked = false

/** Asks the browser to keep the data, unless it does already; at most once while the app runs, so Firefox's question never comes twice. */
export async function keepData(storage = browser()): Promise<boolean | null> {
  const kept = await isKept(storage)
  if (kept !== false || asked || !storage?.persist) return kept
  asked = true
  try {
    return await storage.persist()
  } catch {
    return false
  }
}
