import './edge-fade.css'

/**
 * A row that scrolls sideways (the chips in Atlas and Chronicle) fades out at the edge where it goes on, so a chip cut by the screen's edge
 * reads as "more this way" (P10, et-39). Sets `data-fade` to start, end or both, which edge-fade.css draws; none where everything fits (a
 * computer wraps the chips). Use as `use:edgeFade`.
 */
export function edgeFade(node: HTMLElement): { destroy: () => void } {
  const update = () => {
    const start = node.scrollLeft > 1
    const end = node.scrollLeft + node.clientWidth < node.scrollWidth - 1
    if (start || end) node.dataset.fade = start && end ? 'both' : start ? 'start' : 'end'
    else delete node.dataset.fade
  }
  // The row's width changes with the screen; the chips' with their names, the font once loaded and the chips that come and go.
  const resized = new ResizeObserver(update)
  const watch = () => {
    resized.observe(node)
    for (const chip of node.children) resized.observe(chip)
    update()
  }
  const changed = new MutationObserver(watch)
  changed.observe(node, { childList: true })
  node.addEventListener('scroll', update, { passive: true })
  watch()
  return {
    destroy: () => {
      resized.disconnect()
      changed.disconnect()
      node.removeEventListener('scroll', update)
    },
  }
}
