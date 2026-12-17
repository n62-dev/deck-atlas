/** For a form that has just opened: the keyboard is wanted at once. Use as `use:focusFirst`. */
export function focusFirst(node: HTMLElement): void {
  node.querySelector<HTMLElement>('input, textarea')?.focus()
}

/**
 * For what opens at the end of a screen, maybe below its edge (a question, a card being changed): it comes into view whole, above the
 * way back where a list keeps room for it (scroll-padding-bottom). Use as `use:intoView`.
 */
export function intoView(node: HTMLElement): void {
  node.scrollIntoView({ block: 'nearest' })
}
