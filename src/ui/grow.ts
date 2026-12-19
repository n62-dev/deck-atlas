/**
 * A text box that grows with its text, from its `rows` up to its `max-height` (textarea.kit-field in kit.css), then it scrolls inside.
 * Give it the value as well (`use:grow={note}`), so that a text set from outside fits too, not only one typed.
 */
export function grow(node: HTMLTextAreaElement, _value?: string) {
  const fit = () => {
    // For a moment the box is small again, and Safari scrolls the page back up with it: the page keeps where it was.
    const scrolled: [Element, number][] = []
    for (let box = node.parentElement; box; box = box.parentElement) if (box.scrollTop) scrolled.push([box, box.scrollTop])
    node.style.height = 'auto'
    node.style.height = `${node.scrollHeight}px`
    for (const [box, top] of scrolled) box.scrollTop = top
  }
  // Svelte sets a bound value (bind:value) only after the element's actions, so the first fit waits for it; still before it is drawn.
  queueMicrotask(fit)
  node.addEventListener('input', fit)
  return {
    update: fit,
    destroy: () => node.removeEventListener('input', fit),
  }
}
