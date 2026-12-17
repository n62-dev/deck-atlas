import type { Preferences } from './core/preferences'
import { loadPreferences, PREFERENCES_KEY, savePreferences } from './db/preferences'

/** What this phone's owner chose in Settings, for every screen that needs it. Changing something saves it. */
export class PreferencesState {
  values = $state<Preferences>(loadPreferences())
  /** False once a change couldn’t be saved on this phone: it holds only until the app is closed (stats-11). Nothing shows it yet. */
  saved = $state(true)
  /** The phone itself asks for less motion. */
  private systemReduced = $state(false)

  constructor() {
    // The installed app and a browser tab share the storage: what one window saves, the other shows too.
    if (typeof addEventListener === 'function') {
      addEventListener('storage', event => {
        if (event.key === PREFERENCES_KEY || event.key === null) this.values = loadPreferences()
      })
    }
    if (typeof matchMedia !== 'function') return
    const query = matchMedia('(prefers-reduced-motion: reduce)')
    this.systemReduced = query.matches
    query.addEventListener('change', () => (this.systemReduced = query.matches))
  }

  /** Whether animations are off: by the setting or by the phone. */
  get reducedMotion(): boolean {
    return this.values.reduceMotion || this.systemReduced
  }

  set(change: Partial<Preferences>): void {
    // Only the change goes on top of what is stored, so what another window saved since stays; after a failed save, on top of this window's.
    this.values = { ...(this.saved ? loadPreferences() : this.values), ...change }
    this.saved = savePreferences(this.values)
  }
}

export const preferences = new PreferencesState()
