import { db } from '../../db/database'
import { readGroup } from '../../db/group'
import { keyFromText } from '../../sync/key-link'

let linkedKey = ''

/**
 * Whether the app was opened by a link from a group's QR code on a phone without a group: then Settings opens with the key in the
 * join field, and the person taps Join. The key leaves the address at once, so it stays neither there nor in the history.
 */
export async function openedToJoin(): Promise<boolean> {
  if (!location.hash.startsWith('#join=')) return false
  const link = location.href
  history.replaceState(history.state, '', location.pathname + location.search)
  const key = await keyFromText(link)
  if (key === null || (await readGroup(db)) !== null) return false
  linkedKey = key
  return true
}

/** The key from that link, once. */
export function takeLinkedKey(): string {
  const key = linkedKey
  linkedKey = ''
  return key
}

/** An iPhone keeps a browser tab's storage apart from the installed app's, so it must join inside the app. */
export function inIphoneBrowser(): boolean {
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
  return apple && !installed
}
