import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { loadPreferences, PREFERENCES_KEY } from './db/preferences'
import { fakeStorage } from './db/test-phones'

// Two windows of the app on one phone, such as the installed app and a browser tab: they share the storage (stats-11).
let storage: ReturnType<typeof fakeStorage>
let windows: ((event: { key: string | null }) => void)[]
beforeEach(() => {
  storage = fakeStorage()
  windows = []
  vi.stubGlobal('localStorage', storage)
  vi.stubGlobal('addEventListener', (type: string, listener: (event: { key: string | null }) => void) => type === 'storage' && windows.push(listener))
})
afterEach(() => vi.unstubAllGlobals())

const twoWindows = async () => {
  const { PreferencesState } = await import('./preferences.svelte')
  return [new PreferencesState(), new PreferencesState()]
}

it('keeps what another window saved since this one started', async () => {
  const [first, second] = await twoWindows()
  first.set({ oled: false })
  second.set({ timer: true })
  expect(loadPreferences(storage)).toMatchObject({ oled: false, timer: true })
  expect(second.values).toMatchObject({ oled: false, timer: true })
})

it('shows what another window saved', async () => {
  const [first, second] = await twoWindows()
  first.set({ mentionDuplicates: false, mentioned: ['players/a players/b'] })
  // The browser tells every other window (the storage event); here the first window hears its own too, which changes nothing.
  for (const heard of windows) heard({ key: PREFERENCES_KEY })
  expect(second.values).toMatchObject({ mentionDuplicates: false, mentioned: ['players/a players/b'] })
})

it('says when a change could not be saved, and keeps it in this window until the app is closed', async () => {
  const [tab] = await twoWindows()
  storage.setItem = () => { throw new Error('full') }
  tab.set({ warnings: false })
  expect(tab.saved).toBe(false)
  tab.set({ timer: true })
  expect(tab.values).toMatchObject({ warnings: false, timer: true })

  storage.setItem = (key, value) => void (storage.items[key] = value)
  tab.set({ reduceMotion: true })
  expect(tab.saved).toBe(true)
  expect(loadPreferences(storage)).toMatchObject({ warnings: false, timer: true, reduceMotion: true })
})
