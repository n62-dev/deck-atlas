/**
 * "Out?" appears while someone may still be tapping, so its buttons ignore taps for a moment. `asking` says whether the question is
 * there; call this while a component is set up, since it uses an effect. End turn ignores taps as long after a pass (`once` in TapButton.svelte).
 */
export const WAIT = 600

export function waitAtFirst(asking: () => boolean): { readonly early: boolean; readonly unlessEarly: (action: () => void) => () => void } {
  let early = $state(false)
  $effect(() => {
    if (!asking()) return
    early = true
    const timer = setTimeout(() => (early = false), WAIT)
    return () => clearTimeout(timer)
  })
  return {
    get early() { return early },
    unlessEarly: action => () => { if (!early) action() },
  }
}
