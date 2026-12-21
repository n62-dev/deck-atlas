/**
 * Switching groups starts the app anew (et-28). What it shows then is kept for that one start, in `sessionStorage`: Settings, the group's page
 * there, or "… is ready" after Start.
 */

import { chooseGroup } from '../../db/groups'
import { takeWaitingUpdate } from '../../ui/hold-updates'

const KEY = 'deck-atlas-next-start'

interface NextStart {
  /** Settings' first page, the group's page, or joining (a removed device that has new keys). */
  page: 'settings' | 'group' | 'join'
  started?: boolean
  /** This device has just joined the group: its page says so once, in a toast. */
  joined?: boolean
  /** The group's name as the admin's device said it when this phone joined: shown until the group's own data has arrived. */
  groupName?: string
}

let next: NextStart | null = read()
let page = next?.page ?? null

function read(): NextStart | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as NextStart | null
    sessionStorage.removeItem(KEY)
    return saved?.page === 'settings' || saved?.page === 'group' || saved?.page === 'join' ? saved : null
  } catch {
    return null
  }
}

/**
 * Starts the app anew, which opens the group chosen for it (`chooseGroup`), and shows this. With a new version waiting it is taken by this one reload (`takeWaitingUpdate`): a plain reload
 * would only start the old version again, which then reloads for the update and has used up what is shown (bug hunt J9).
 */
export function startAnew(shown: NextStart): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(shown))
  } catch {
    // Without storage the app starts at home.
  }
  if (!takeWaitingUpdate()) location.reload()
}

/** Shows this without a new start, on the group's page, which reads it as it opens. */
export function showNext(shown: Omit<NextStart, 'page'>): void {
  next = { page: 'group', ...shown }
}

/** The page to open after a new start, once. */
export function takeStartPage(): NextStart['page'] | null {
  const was = page
  page = null
  return was
}

/** Whether the open group has just started on this phone: its page says "… is ready" until Settings is left (`forgetStarted`). */
export const justStarted = (): boolean => next?.started === true

export function forgetStarted(): void {
  if (next) {
    next.started = next.joined = false
    next.groupName = undefined
  }
}

/** The name of the group this phone has just joined, before its data has arrived. */
export const joinedGroupName = (): string | undefined => next?.groupName

/** Whether this phone has just joined the open group and not said so yet: its page says "… was added" in a toast, once (`forgetJoined`). */
export const justJoined = (): boolean => next?.joined === true

export function forgetJoined(): void {
  if (next) next.joined = false
}

/** Opens another group: the app starts anew with it, on Settings' first page unless told otherwise. Never during a game. */
export function switchTo(database: string, shown: NextStart = { page: 'settings' }): void {
  chooseGroup(database)
  startAnew(shown)
}
