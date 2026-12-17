/** How to close each overlay or card that is open, the newest last. */
const open: (() => void)[] = []

/**
 * Calls `onClose` when back is pressed (Android's button, Safari's swipe back, Escape in Chrome), instead of going back a screen: for
 * an overlay, and for a card or question inside a screen that has a Cancel. Returns a function that stops it. back-button.ts gets the
 * press and calls `closeNewest`.
 */
export function closeOnBack(onClose: () => void): () => void {
  const close = () => onClose()
  open.push(close)
  return () => void open.splice(open.lastIndexOf(close), 1)
}

/** Closes the newest overlay or card, if one is open. */
export function closeNewest(): boolean {
  const close = open.at(-1)
  close?.()
  return close !== undefined
}
