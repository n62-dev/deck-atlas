import { db } from '../../db/database'
import { readGroup } from '../../db/group'
import { keyFromText } from '../../sync/key-link'

let linkedKey = ''
let ignored = false

/**
 * Whether the app was opened by a link from a group's QR code: on a phone without a group (`join`) Settings opens with the key in the
 * join field, and the person taps Join; on a phone in a group (`in-group`) the group's page says why nothing happens (et-26). The key
 * leaves the address at once, so it stays neither there nor in the history.
 */
export async function openedToJoin(): Promise<'join' | 'in-group' | null> {
  if (!location.hash.startsWith('#join=')) return null
  const link = location.href
  history.replaceState(history.state, '', location.pathname + location.search)
  const key = await keyFromText(link)
  if (key === null) return null
  if ((await readGroup(db)) !== null) return ((ignored = true), 'in-group')
  linkedKey = key
  return 'join'
}

/** The key from that link, once. */
export function takeLinkedKey(): string {
  const key = linkedKey
  linkedKey = ''
  return key
}

/** Whether a link was opened on a phone in a group, once: the group's page says why nothing was joined (D-3 of the move rehearsal). */
export function takeIgnoredLink(): boolean {
  const was = ignored
  ignored = false
  return was
}

/** An iPhone keeps a browser tab's storage apart from the installed app's, so it must join inside the app. */
export function inIphoneBrowser(): boolean {
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
  return apple && !installed
}
