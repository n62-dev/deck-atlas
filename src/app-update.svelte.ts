import { updatesHeld, whenUpdatesFree, whenUpdateWanted } from './ui/hold-updates'

/**
 * `ready` is true once a new version has been downloaded. It starts after `install`, or when the app is next opened. The app asks for a new version when it starts and whenever it comes
 * back to the front (at most once a minute), and takes a waiting one at once, unless something holds updates (`holdUpdates`, src/ui/hold-updates.ts): a game, or a joining, adding or admin screen, where a reload
 * would cost the person what they are doing. Then the "New version" bar stays, and the update is taken when the last hold is released.
 */
export const appUpdate = $state({ ready: false, install })

/** At least this long between two asks for a new version. */
const ASK_EVERY = 60_000

let registration: ServiceWorkerRegistration | undefined
let lastAsk = Number.NEGATIVE_INFINITY
let reloading = false

/** A new version is waiting and nothing holds it: taken. Looked at after a moment, so that the screens of a restored game or an open page have held first. */
function takeIfIdle(): void {
  if (!appUpdate.ready || reloading) return
  setTimeout(() => {
    if (updatesHeld() || reloading || !appUpdate.ready) return
    reloading = true
    install()
  }, 0)
}

whenUpdatesFree(() => takeIfIdle())
whenUpdateWanted(() => {
  if (!appUpdate.ready) return false
  reloading = true
  install()
  return true
})

const ready = () => {
  appUpdate.ready = true
  takeIfIdle()
}

function ask(): void {
  if (!registration || Date.now() - lastAsk < ASK_EVERY) return
  lastAsk = Date.now()
  registration.update().catch(() => {})
}

async function register(): Promise<void> {
  const current = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
  registration = current

  const check = () => {
    // Without a controller this is the very first visit, and there is nothing to update.
    if (current.waiting && navigator.serviceWorker.controller) ready()
  }
  const watchDownload = () => current.installing?.addEventListener('statechange', check)
  check()
  watchDownload()
  current.addEventListener('updatefound', watchDownload)
  // "Update" in another window of the app (the installed one and a browser tab share the worker) switches this window to the new worker
  // too, which no longer holds this version's files: offer the reload here as well (build-4). A first visit has no worker to switch from.
  if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', ready)

  // An installed app can stay open for weeks, so look for a new version when it starts and whenever it comes back into view.
  ask()
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && ask())
}

function install(): void {
  // Nothing is waiting any more when another window has already switched to the new version.
  if (!registration?.waiting) return location.reload()
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
  registration.waiting.postMessage('use-new-version')
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  register().catch(error => console.error('Offline use is not available', error))
}
