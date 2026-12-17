// Makes the app open without a connection. The build fills in VERSION and FILES and writes this as dist/sw.js.
// Type-checked by tsconfig.worker.json.
const worker = /** @type {ServiceWorkerGlobalScope} */ (/** @type {unknown} */ (self))
const VERSION = '__VERSION__'
// Each file with its SHA-256 (build-8): a start page or file from another version, as a deploy between two requests could give, fails the
// download like a missing one.
const FILES = { __FILES__: '' }

const PREFIX = `deck-atlas ${worker.registration.scope} `
const CACHE = PREFIX + VERSION

// A new version is downloaded completely before it can be used. If one file fails, the old version stays.
worker.addEventListener('install', event => {
  const requests = Object.entries(FILES).map(([file, integrity]) => new Request(file, { cache: 'reload', integrity }))
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(requests)))
})

// It then waits until the app is closed, or until someone taps Update (src/app-update.svelte.ts).
worker.addEventListener('message', event => {
  if (event.data === 'use-new-version') void worker.skipWaiting()
})

worker.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(names =>
      Promise.all(names.filter(name => name.startsWith(PREFIX) && name !== CACHE).map(name => caches.delete(name)))
    )
  )
})

// Only the app's own files come from the cache. Everything else goes to the network and is never stored.
worker.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== worker.location.origin) return
  event.respondWith(
    caches
      .open(CACHE)
      .then(cache => cache.match(request, { ignoreVary: true, ignoreSearch: request.mode === 'navigate' }))
      .then(cached => cached ?? fetch(request))
  )
})
