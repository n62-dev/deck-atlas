import { closeNewest } from './close-on-back'

/** How long "Press back again to exit", and with it the way out, stays. */
export const EXIT_WINDOW = 2000

export interface Screens {
  /** On the first screen, from where back leaves the app. */
  atHome(): boolean
  /** One screen back: inside an area to the screen before, or from an area to home. */
  goBack(): void
  /** Shows or hides "Press back again to exit". */
  showExitHint(shown: boolean): void
}

interface CloseWatcher {
  onclose: (() => void) | null
  destroy(): void
}

const onGuard = () => (history.state as { backGuard?: boolean } | null)?.backGuard === true

/**
 * Keeps Android's back button (and Safari's swipe back) from leaving the app by accident. Only the second press at home within
 * EXIT_WINDOW goes through; every other press goes one step: the newest overlay or open card (close-on-back.ts), the screen before,
 * home.
 *
 * Chrome sends back to a CloseWatcher, and this keeps one open, the only one in the app: after each press it opens the next. A page
 * may always hold one without a tap, so two presses in a row work too. A history entry can't do that in Chrome: one that a page adds
 * without a tap, as after a press, is skipped by the next press, which then left the app (emulator test, chronicle-1). Escape on a
 * computer is the same close request.
 *
 * Other browsers (Firefox, Safari's swipe back) step back in the history: an extra entry, the guard, stays on top; back steps off it,
 * and the app does what back means here, then puts the guard back. In Chrome the guard only matters for the press that leaves.
 * Returns a function that stops it.
 */
export function guardBack(screens: Screens): () => void {
  const Watcher = (globalThis as { CloseWatcher?: new () => CloseWatcher }).CloseWatcher
  let watcher: CloseWatcher | undefined
  let exitTimer: ReturnType<typeof setTimeout> | undefined

  /** Opens Chrome's watcher, unless it is open. */
  function watch() {
    if (!Watcher || watcher) return
    watcher = new Watcher()
    watcher.onclose = () => {
      watcher = undefined
      back()
    }
  }

  function guard() {
    clearTimeout(exitTimer)
    exitTimer = undefined
    screens.showExitHint(false)
    watch()
    // Chrome skips entries that a page added without a tap, so this one goes on after one, never at the start. Without the # of the
    // address: a QR code's join link holds the group key, which must never come back into the history.
    if (!onGuard()) history.pushState({ backGuard: true }, '', location.pathname + location.search)
  }

  /** One press of back, which didn't leave. */
  function back() {
    if (closeNewest()) {
      // An overlay or a card closed.
    } else if (!screens.atHome()) {
      screens.goBack()
    } else {
      // No watcher now, so the next press goes to the history and leaves.
      screens.showExitHint(true)
      exitTimer = setTimeout(guard, EXIT_WINDOW)
      return
    }
    guard()
  }

  function steppedBack() {
    // Opening a link with a # (a QR code's join link in a tab with the app) adds an entry too: that is no back press.
    if (location.hash) return
    // The second press at home, which still landed in the app: on out.
    if (exitTimer !== undefined) return history.back()
    back()
  }

  watch()
  addEventListener('pointerup', guard, true)
  addEventListener('popstate', steppedBack)
  return () => {
    clearTimeout(exitTimer)
    watcher?.destroy()
    removeEventListener('pointerup', guard, true)
    removeEventListener('popstate', steppedBack)
  }
}
