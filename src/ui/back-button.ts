import { closeNewest } from './close-on-back'

/** How long "Press back again to exit" stays, and with it the way out. */
export const EXIT_WINDOW = 2000

export interface Screens {
  /** On the first screen, from where back leaves the app. */
  atHome(): boolean
  /** One screen back: inside an area to the screen before, or from an area to home. */
  goBack(): void
  /** Shows or hides "Press back again to exit". */
  showExitHint(shown: boolean): void
}

const onGuard = () => (history.state as { backGuard?: boolean } | null)?.backGuard === true

/**
 * Keeps Android's back button (and Safari's swipe back) from leaving the app by accident. An extra history entry, the guard, stays on
 * top: back steps off it, and the app does what back means here, then puts the guard back. Only the second press at home within
 * EXIT_WINDOW goes through. Overlays don't get entries; Chrome closes them through CloseWatcher, other browsers come here.
 * Returns a function that stops it.
 */
export function guardBack(screens: Screens): () => void {
  let exitTimer: ReturnType<typeof setTimeout> | undefined

  // Chrome skips entries that a page added without a tap, so the guard goes on after one, never at the start. Without the # of the
  // address: a QR code's join link holds the group key, which must never come back into the history.
  function guard() {
    clearTimeout(exitTimer)
    exitTimer = undefined
    screens.showExitHint(false)
    if (!onGuard()) history.pushState({ backGuard: true }, '', location.pathname + location.search)
  }

  function back() {
    // Opening a link with a # (a QR code's join link in a tab with the app) adds an entry too: that is no back press.
    if (location.hash) return
    // The second press at home, which still landed in the app: on out.
    if (exitTimer !== undefined) return history.back()
    if (closeNewest()) {
      // An overlay closed.
    } else if (!screens.atHome()) {
      screens.goBack()
    } else {
      screens.showExitHint(true)
      exitTimer = setTimeout(guard, EXIT_WINDOW)
      return
    }
    guard()
  }

  addEventListener('pointerup', guard, true)
  addEventListener('popstate', back)
  return () => {
    clearTimeout(exitTimer)
    removeEventListener('pointerup', guard, true)
    removeEventListener('popstate', back)
  }
}
