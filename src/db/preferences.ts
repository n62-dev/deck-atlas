import { readPreferences, type Preferences } from '../core/preferences'

/** The preferences, kept on this phone only (localStorage, like the running game), so they are there before the database is. */

export const PREFERENCES_KEY = 'deck-atlas-preferences'

export function loadPreferences(storage: Pick<Storage, 'getItem'> = localStorage): Preferences {
  try {
    return readPreferences(JSON.parse(storage.getItem(PREFERENCES_KEY) ?? 'null'))
  } catch {
    return readPreferences(null)
  }
}

export function savePreferences(preferences: Preferences, storage: Pick<Storage, 'setItem'> = localStorage): boolean {
  try {
    storage.setItem(PREFERENCES_KEY, JSON.stringify(preferences))
    return true
  } catch {
    return false
  }
}
