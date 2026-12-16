interface CloseWatcher {
  onclose: (() => void) | null
  destroy(): void
}

/** How to close each overlay that is open, the newest last. */
const open: (() => void)[] = []

/**
 * Calls `onClose` when Android's back button is pressed, instead of leaving the app. Returns a function that stops it.
 * Chrome tells a CloseWatcher. Browsers without one (Firefox, Safari's swipe back) step back in the history instead; back-button.ts
 * then calls `closeNewest`.
 */
export function closeOnBack(onClose: () => void): () => void {
  const close = () => onClose()
  open.push(close)
  const Watcher = (globalThis as { CloseWatcher?: new () => CloseWatcher }).CloseWatcher
  const watcher = Watcher ? new Watcher() : null
  if (watcher) watcher.onclose = close
  return () => {
    open.splice(open.lastIndexOf(close), 1)
    watcher?.destroy()
  }
}

/** Closes the newest overlay, if one is open. */
export function closeNewest(): boolean {
  const close = open.at(-1)
  close?.()
  return close !== undefined
}
