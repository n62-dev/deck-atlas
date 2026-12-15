import { resume, type Running, type TableSetup } from '../core/table'
import { isEntry } from '../core/timeline'

/**
 * The game on the table, kept on this phone only so that closing the app loses nothing. It is the setup and the timeline; the table is
 * worked out from them again (core/table.ts). The group's database only gets the game on Done.
 */

export const RUNNING_GAME_KEY = 'deck-atlas-running-game'
const VERSION = 1

type StorageReader = Pick<Storage, 'getItem'>
type StorageWriter = Pick<Storage, 'setItem'>
type StorageRemover = Pick<Storage, 'removeItem'>

function isSetup(value: unknown): value is TableSetup {
  if (typeof value !== 'object' || value === null) return false
  const { startingLife, commanders } = value as Partial<TableSetup>
  return Number.isInteger(startingLife) && startingLife! >= 1 && startingLife! <= 9999
    && Array.isArray(commanders) && commanders.length >= 2 && commanders.length <= 6
    && commanders.every(count => count === 1 || count === 2)
}

export function loadRunningGame(storage: StorageReader = localStorage): Running | null {
  try {
    const saved: unknown = JSON.parse(storage.getItem(RUNNING_GAME_KEY) ?? 'null')
    if (typeof saved !== 'object' || saved === null) return null
    const { version, setup, timeline } = saved as Record<string, unknown>
    if (version !== VERSION || !isSetup(setup) || !Array.isArray(timeline) || !timeline.every(isEntry)) return null
    return resume(setup, timeline)
  } catch {
    return null
  }
}

export function saveRunningGame({ setup, timeline }: Running, storage: StorageWriter = localStorage): boolean {
  try {
    storage.setItem(RUNNING_GAME_KEY, JSON.stringify({ version: VERSION, setup, timeline }))
    return true
  } catch {
    return false
  }
}

export function clearRunningGame(storage: StorageRemover = localStorage): void {
  try {
    storage.removeItem(RUNNING_GAME_KEY)
  } catch {
    // Storage can be unavailable in private or restricted browser contexts.
  }
}
