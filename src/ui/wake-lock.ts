/** Keeps the screen on until the returned function is called. Does nothing where the browser can't or won't. */
export function keepScreenOn(): () => void {
  if (!('wakeLock' in navigator)) return () => {}

  let stopped = false
  let lock: WakeLockSentinel | null = null

  async function request() {
    if (document.visibilityState !== 'visible') return
    try {
      const granted = await navigator.wakeLock.request('screen')
      if (stopped) void granted.release()
      else lock = granted
    } catch {
      // The browser may refuse, for example when the battery is low.
    }
  }

  // The browser drops the lock whenever the app goes to the background.
  document.addEventListener('visibilitychange', request)
  void request()

  return () => {
    stopped = true
    document.removeEventListener('visibilitychange', request)
    void lock?.release()
  }
}
