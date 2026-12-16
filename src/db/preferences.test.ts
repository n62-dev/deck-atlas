import { describe, expect, it } from 'vitest'
import { DEFAULT_PREFERENCES } from '../core/preferences'
import { loadPreferences, PREFERENCES_KEY, savePreferences } from './preferences'

function storage(initial?: string) {
  const items = new Map<string, string>(initial === undefined ? [] : [[PREFERENCES_KEY, initial]])
  return { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value) }
}

describe('preferences on this phone', () => {
  it('starts with the defaults', () => {
    expect(loadPreferences(storage())).toEqual(DEFAULT_PREFERENCES)
  })

  it('brings back what was saved', () => {
    const phone = storage()
    const chosen = { ...DEFAULT_PREFERENCES, lives: { duel: 20 }, timer: true }
    expect(savePreferences(chosen, phone)).toBe(true)
    expect(loadPreferences(phone)).toEqual(chosen)
  })

  it('falls back to the defaults for something broken, and says when it could not save', () => {
    expect(loadPreferences(storage('{not json'))).toEqual(DEFAULT_PREFERENCES)
    expect(savePreferences(DEFAULT_PREFERENCES, { setItem: () => { throw new Error('full') } })).toBe(false)
  })
})
