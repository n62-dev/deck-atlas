/** For a form that has just opened: the keyboard is wanted at once. Use as `use:focusFirst`. */
export function focusFirst(node: HTMLElement): void {
  node.querySelector<HTMLElement>('input, textarea')?.focus()
}
