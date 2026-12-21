/**
 * Screens where a reload would cost the person what they are doing (a game, joining a group, adding a device, the admin panel) hold updates while they are open: a new version of
 * the app that is waiting is then not taken at once, and the "New version" bar stays (`src/app-update.svelte.ts`). It is taken when the last hold is released.
 */
let holds = 0
let onFree: () => void = () => {}

/** Holds updates until the returned function is called. Calling it twice does no harm. */
export function holdUpdates(): () => void {
  holds++
  let held = true
  return () => {
    if (!held) return
    held = false
    if (--holds === 0) onFree()
  }
}

export const updatesHeld = (): boolean => holds > 0

/** Calls `handler` whenever the last hold is released. One handler. */
export function whenUpdatesFree(handler: () => void): void {
  onFree = handler
}
