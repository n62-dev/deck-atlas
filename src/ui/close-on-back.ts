/** Each overlay or card that is open, the newest last: how to close it. */
const open: { onClose: () => void }[] = []
/** Told when one opens or closes: back-button.ts, which keeps a history entry for each outside Chrome. */
let changed = () => {}

/**
 * Calls `onClose` when back is pressed (Android's button, Safari's swipe back, Escape in Chrome), instead of going back a screen: for
 * an overlay, and for a card or question inside a screen that has a Cancel. Returns a function that stops it. back-button.ts gets the
 * press and calls `closeNewest`.
 */
export function closeOnBack(onClose: () => void): () => void {
  const layer = { onClose }
  open.push(layer)
  changed()
  return () => {
    open.splice(open.indexOf(layer), 1)
    changed()
  }
}

/** Closes the newest overlay or card, if one is open. */
export function closeNewest(): boolean {
  const layer = open.at(-1)
  layer?.onClose()
  return layer !== undefined
}

/** Whether `onClose`, as given to closeOnBack, belongs to the newest overlay or card: nothing is open on top of it. */
export const isNewest = (onClose: () => void): boolean => open.at(-1)?.onClose === onClose

/** How many overlays and cards are open. */
export const openLayers = (): number => open.length

/** Calls `listener` each time an overlay or card opens or closes, until the returned function is called. */
export function onLayersChange(listener: () => void): () => void {
  changed = listener
  return () => (changed = () => {})
}
