import { loadRunningGame } from '../../db/running-game'
import { groupId } from '../../sync/group-key'
import { keyFromText } from '../../sync/key-link'
import { groupWithId, switchTo } from './add-group'
import { showNext, takeStartPage } from './next-start'

let linkedKey = ''

/**
 * Where Settings opens at the app's start, if anywhere: after a new start for another group (et-28) its page or Settings' first page; after
 * a link from a group's QR code, joining with the key filled in (`join`), or for a group this phone has, its page with "You're already in …"
 * (another group of the phone opens first, which starts the app anew); a key with a typo or cut short opens joining too, which says so as for
 * a typed one (E4-2). While a game runs, Settings' first page, as groups switch only between games. The key leaves the address at once, so it
 * stays neither there nor in the history.
 */
export async function openedToJoin(): Promise<'join' | 'group' | 'settings' | null> {
  const page = takeStartPage()
  if (page) return page
  if (!location.hash.startsWith('#join=')) return null
  const [link, linked] = [location.href, location.hash.slice('#join='.length)]
  history.replaceState(history.state, '', location.pathname + location.search)
  if (loadRunningGame() !== null) return 'settings'
  const key = await keyFromText(link)
  if (key === null) return ((linkedKey = linked), 'join')
  const ours = await groupWithId(await groupId(key))
  if (ours && !ours.open) {
    switchTo(ours.database, { page: 'group', already: true })
    return null
  }
  if (ours) return (showNext({ already: true }), 'group')
  linkedKey = key
  return 'join'
}

/** The key from that link, once; as the link held it if it isn't one. */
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
