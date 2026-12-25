/**
 * Burn-in protection for a window that may stay open for long (Planechase, the schemes): it wanders a pixel every 2 seconds, never while a
 * finger is down, and closes after a minute untouched.
 */
export class QuietWindow {
  shift = $state([0, 0])
  private fingers = 0
  private quietSince = Date.now()

  constructor(amoled: () => boolean, onClose: () => void) {
    $effect(() => {
      if (!amoled()) return
      let step = 0
      const timer = setInterval(() => {
        if (Date.now() - this.quietSince >= 60_000) return onClose()
        if (this.fingers > 0) return
        step++
        this.shift = [Math.round(3 * Math.sin(step / 5)), Math.round(3 * Math.sin(step / 7))]
      }, 2000)
      return () => clearInterval(timer)
    })
  }

  touched = () => ((this.fingers += 1), (this.quietSince = Date.now()))
  lifted = () => ((this.fingers = Math.max(0, this.fingers - 1)), (this.quietSince = Date.now()))
}
