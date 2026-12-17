/** `ready` is true once a new version has been downloaded. It starts after `install`, or when the app is next opened. */
export const appUpdate = $state({ ready: false, install })

let registration: ServiceWorkerRegistration | undefined

async function register(): Promise<void> {
  const current = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
  registration = current

  const check = () => {
    // Without a controller this is the very first visit, and there is nothing to update.
    if (current.waiting && navigator.serviceWorker.controller) appUpdate.ready = true
  }
  const watchDownload = () => current.installing?.addEventListener('statechange', check)
  check()
  watchDownload()
  current.addEventListener('updatefound', watchDownload)
  // "Update" in another window of the app (the installed one and a browser tab share the worker) switches this window to the new worker
  // too, which no longer holds this version's files: offer the reload here as well (build-4). A first visit has no worker to switch from.
  if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => (appUpdate.ready = true))

  // An installed app can stay open for weeks, so look for a new version whenever it comes back into view.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') current.update().catch(() => {})
  })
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
