import { closeNewest, onLayersChange, openLayers } from './close-on-back'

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

export interface BackButton {
  /** How many screens lie above home now, each one press of back (src/screen-levels.ts; overlays and cards not counted). */
  follow(levels: number): void
  stop(): void
}

interface CloseWatcher {
  onclose: (() => void) | null
  destroy(): void
}

const onGuard = () => (history.state as { backGuard?: boolean } | null)?.backGuard === true
/** Outside Chrome: how many entries the app has put above the one it started on, the one the browser is on now. */
const levelHere = () => (history.state as { level?: number } | null)?.level ?? 0
// Without the # of the address: a QR code's join link holds the group key, which must never come back into the history.
const here = () => location.pathname + location.search

/**
 * Keeps Android's back button (and Safari's swipe back) from leaving the app by accident. Only the second press at home within
 * EXIT_WINDOW goes through; every other press goes one step: the newest overlay or open card (close-on-back.ts), the screen before,
 * home.
 *
 * Chrome sends back to a CloseWatcher, and this keeps one open, the only one in the app: after each press it opens the next. A page
 * may always hold one without a tap, so two presses in a row work too. A history entry can't do that in Chrome: one that a page adds
 * without a tap, as after a press, is skipped by the next press, which then left the app (emulator test, chronicle-1). Escape on a
 * computer is the same close request. The history only holds one extra entry, the guard, for the press that leaves.
 *
 * Other browsers (Safari's swipe back, Firefox) step back in the history, and the history holds one entry per step (et-24): the one the
 * app started on, then home, then one for each screen, overlay and card above it. Safari shows the picture of the entry below while the
 * finger swipes, taken when that entry was left, so it shows the screen one comes back to. Opening a level adds its entry at once,
 * on the tap; a step back by the browser is the press, which goes one step and adds nothing; going back in the app (its own Back, Cancel,
 * home from deep inside) steps the history back as many entries, and that step is no press. At home the press steps onto the first
 * entry, asks, and the next one leaves; home's entry comes back when the question goes. Nothing is added before the first tap.
 *
 * Returns the way to tell it the levels, and to stop it.
 */
export function guardBack(screens: Screens): BackButton {
  const Watcher = (globalThis as { CloseWatcher?: new () => CloseWatcher }).CloseWatcher
  let watcher: CloseWatcher | undefined
  let exitTimer: ReturnType<typeof setTimeout> | undefined
  // Outside Chrome: the entry the app started on (after a reload one of those of the load before: the app stays above them), the
  // screens' levels, whether the page was tapped, a step back of the app's own under way, a step waiting.
  const first = levelHere()
  let levels = 0
  let tapped = false
  let moving = false
  let stepping = false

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
    if (!Watcher) return step()
    watch()
    // Chrome skips entries that a page added without a tap, so this one goes on after one, never at the start.
    if (!onGuard()) history.pushState({ backGuard: true }, '', here())
  }

  /** One press of back, which didn't leave. */
  function back() {
    if (closeNewest()) {
      // An overlay or a card closed.
    } else if (!screens.atHome()) {
      screens.goBack()
    } else {
      // No watcher now, nor home's entry, so the next press goes to the history and leaves.
      screens.showExitHint(true)
      exitTimer = setTimeout(guard, EXIT_WINDOW)
      return
    }
    guard()
  }

  /** The entry the history should be on outside Chrome: home's is the one above the first, the first is for the question at home. */
  const wanted = () => (exitTimer === undefined ? first + 1 + levels + openLayers() : first)

  /**
   * Outside Chrome, brings the history to `wanted`: once the screens have settled after a tap or a press (Svelte updates them in a
   * microtask, overlays one by one), and before the browser paints them, so an entry that is left holds the picture of its screen.
   */
  function step() {
    if (Watcher || stepping) return
    stepping = true
    queueMicrotask(() => {
      stepping = false
      if (!tapped || moving) return
      const [at, want] = [levelHere(), wanted()]
      for (let level = at + 1; level <= want; level++) history.pushState({ level }, '', here())
      if (want >= at) return
      moving = true
      history.go(want - at)
    })
  }

  function steppedBack() {
    // The app's own step back has arrived.
    if (moving) return void ((moving = false), step())
    // Opening a link with a # (a QR code's join link in a tab with the app) adds an entry too: that is no back press.
    if (location.hash) return
    // The second press at home, which still landed in the app: on out.
    if (exitTimer !== undefined) return history.back()
    // Outside Chrome a step forward is no press either: the history goes back to where the app is.
    if (Watcher || levelHere() < wanted()) back()
    else step()
  }

  function tap() {
    tapped = true
    guard()
  }

  watch()
  addEventListener('pointerup', tap, true)
  addEventListener('popstate', steppedBack)
  const unwatchLayers = onLayersChange(step)
  return {
    follow(now) {
      levels = now
      step()
    },
    stop() {
      // A step still waiting adds nothing either.
      tapped = false
      clearTimeout(exitTimer)
      watcher?.destroy()
      unwatchLayers()
      removeEventListener('pointerup', tap, true)
      removeEventListener('popstate', steppedBack)
    },
  }
}
