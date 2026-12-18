/**
 * Rings that turn for ever (home's device, its dashed circles, every orb) stand where the clock says (Norman, et-33): a turn of 80 seconds
 * is a quarter round 20 seconds past the full minute, on every screen and after a reload, and again when the phone wakes (a sleeping phone
 * may hold the page's own time). So nothing jumps or starts over when home is drawn anew. Only animations that repeat for ever are set:
 * a flight or a fade on the same element runs as it is. What stands still (Reduce motion, AMOLED's pause) stands still at that angle.
 */
export function followClock(element: Element, now: () => number = Date.now): () => void {
  const sync = () => {
    for (const animation of element.getAnimations({ subtree: true })) {
      const timing = animation.effect?.getComputedTiming()
      if (timing?.iterations === Infinity && typeof timing.duration === 'number' && timing.duration > 0) {
        animation.currentTime = now() % timing.duration
      }
    }
  }
  const onShow = () => document.visibilityState === 'visible' && sync()
  sync()
  document.addEventListener('visibilitychange', onShow)
  return () => document.removeEventListener('visibilitychange', onShow)
}
