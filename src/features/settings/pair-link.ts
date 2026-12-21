/**
 * A joining code opened as a link, from the phone's camera or a message: `https://atlas.n62.dev/#pair=…` (docs/members-design.md section 4). It is read once, when the app
 * starts, and leaves the address at once, so that it stays neither there nor in the history. Joining opens with that code as the other device's, in the app that was opened.
 */
const PAIR = '#pair='

let linked = ''
if (typeof location !== 'undefined' && location.hash.startsWith(PAIR)) {
  linked = location.href
  history.replaceState(history.state, '', location.pathname + location.search)
}

/** Whether the app was opened with a joining code. */
export const openedWithPair = (): boolean => linked !== ''

/** The link the app was opened with, once. */
export function takePairLink(): string {
  const link = linked
  linked = ''
  return link
}

/** An iPhone's browser keeps a tab's storage apart from the installed app's, so joining there would put the group where the home-screen app can't see it (phone test 2026-12-20). */
export function inIphoneBrowser(agent = navigator.userAgent, touch = navigator.maxTouchPoints, installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true): boolean {
  const apple = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && touch > 1)
  return apple && !installed
}
