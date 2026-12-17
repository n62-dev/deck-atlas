/**
 * Built-ins that older phones lack but the bundled code calls. Imported first in `main.ts`, before anything that may call them.
 * Only what is really called; see "Older browsers" under "Over the same Wi-Fi" in docs/data-and-sync.md.
 */

type Resolvers = { promise: Promise<unknown>, resolve: (value: unknown) => void, reject: (reason?: unknown) => void }

/**
 * `Promise.withResolvers` (Chrome 119, Safari 17.4). Trystero calls it on every message; without it, sharing over the Wi-Fi fails on
 * every save (Chrome 113, emulator test, 2026-12-17). A real one is left alone.
 */
export function addWithResolvers(constructor: PromiseConstructor) {
  const promise = constructor as { withResolvers?: () => Resolvers }
  promise.withResolvers ??= () => {
    const resolvers = {} as Resolvers
    resolvers.promise = new Promise((resolve, reject) => Object.assign(resolvers, { resolve, reject }))
    return resolvers
  }
}

addWithResolvers(Promise)
