import type { SettingsPage } from './features/settings/Settings.svelte'
import type { Area } from './ui/areas'

/** What App.svelte shows: its screens' state. */
export interface Shown {
  /** A game is running, and its end screen is open. */
  game: { running: boolean; ending: unknown }
  /** The tab bar instead of the atlas device: then Battlefield is home. */
  tabs: boolean
  /** Battlefield opens on the start table, which has the window for a new game below it. */
  startTable: boolean
  /** The start table opens out of the device's core. */
  committing: boolean
  /** The window for a new game, and where it was opened from. */
  choosing: 'home' | 'table' | null
  area: Area | null
  /**
   * Chronicle's pages above its first screen, and whether the deck's page in Atlas was opened from there; or whether Chronicle was opened from
   * a deck's page, with what was below that page and the pages it opened with.
   */
  chronicle: { pages: unknown[]; deckOpen: boolean; fromDeck?: { pages: unknown[]; deckOpen: boolean; base: number } | null }
  openDeck: string | null
  editingDeck: boolean
  stylingDeck: boolean
  settingsPage: SettingsPage
  /** The page one level below a Settings page (`pageBelow` of Settings.svelte). */
  pageBelow: (page: SettingsPage) => SettingsPage
}

/**
 * How many screens lie above home, each one press of back: App.svelte's goBack goes one level down, and its atHome is level 0. Outside
 * Chrome back-button.ts keeps a history entry for each (and for each overlay and card), so Safari's swipe shows the screen below (et-24).
 * The start table lies above the window for a new game, which lies above home, from the moment its orb goes into the device's core.
 */
export function screenLevels(shown: Shown): number {
  const { area, chronicle } = shown
  if (shown.game.running) return shown.game.ending ? 1 : 0
  const table = shown.tabs ? 0 : shown.startTable ? 2 : 1
  if (shown.committing) return table
  if (shown.choosing) return shown.choosing === 'table' ? table + 1 : 1
  if (area === 'battlefield') return table
  const from = chronicle.fromDeck
  // A deck's page lies above Atlas, or above Chronicle and its pages; Chronicle opened from it above that.
  if (area === 'chronicle' && from) return (from.deckOpen ? 1 + from.pages.length : 1) + 1 + 1 + chronicle.pages.length - from.base
  if (area === 'chronicle') return 1 + chronicle.pages.length
  if (area === 'atlas') {
    const below = chronicle.deckOpen ? 1 + chronicle.pages.length : 1
    return below + Number(shown.openDeck !== null) + Number(shown.editingDeck) + Number(shown.stylingDeck)
  }
  if (area === 'settings') {
    let level = 1
    for (let page = shown.settingsPage; page; page = shown.pageBelow(page)) level++
    return level
  }
  return 0
}

/** Home with nothing open, where "What’s new" may come. With the tab bar home is the start table: there Atlas's or Chronicle's first screen instead. */
export function atRest(shown: Shown): boolean {
  if (shown.game.running) return false
  if (shown.tabs) return (shown.area === 'atlas' || shown.area === 'chronicle') && screenLevels(shown) === 1
  return shown.area === null && screenLevels(shown) === 0
}
