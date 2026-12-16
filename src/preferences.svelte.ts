import type { Preferences } from './core/preferences'
import { loadPreferences, savePreferences } from './db/preferences'

/** What this phone's owner chose in Settings, for every screen that needs it. Changing something saves it. */
export class PreferencesState {
  values = $state<Preferences>(loadPreferences())
  /** The phone itself asks for less motion. */
  private systemReduced = $state(false)

  constructor() {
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
    this.values = { ...this.values, ...change }
    savePreferences(this.values)
  }
}

export const preferences = new PreferencesState()
