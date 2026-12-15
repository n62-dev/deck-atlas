interface CloseWatcher {
  onclose: (() => void) | null
  destroy(): void
}

/**
 * Calls `onClose` when Android's back button is pressed, instead of leaving the app. Returns a function that stops it.
 * Browsers without CloseWatcher, like the iPhone's, have no back button to handle.
 */
export function closeOnBack(onClose: () => void): () => void {
  const Watcher = (globalThis as { CloseWatcher?: new () => CloseWatcher }).CloseWatcher
  if (!Watcher) return () => {}
  const watcher = new Watcher()
  watcher.onclose = onClose
  return () => watcher.destroy()
}
