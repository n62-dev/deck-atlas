/**
 * Switching groups starts the app anew (et-28). What it shows then is kept for that one start, in `sessionStorage`: Settings, the group's page
 * there, "… is ready" after Start, or "You're already in …" after the key of a group this phone has. The same flags serve without a new start,
 * when the open group is the one.
 */

const KEY = 'deck-atlas-next-start'

interface NextStart {
  /** Settings' first page, or the group's page. */
  page: 'settings' | 'group'
  started?: boolean
  already?: boolean
}

let next: NextStart | null = read()
let page = next?.page ?? null

function read(): NextStart | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as NextStart | null
    sessionStorage.removeItem(KEY)
    return saved?.page === 'settings' || saved?.page === 'group' ? saved : null
  } catch {
    return null
  }
}

/** Starts the app anew, which opens the group chosen for it (`chooseGroup`), and shows this. */
export function startAnew(shown: NextStart): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(shown))
  } catch {
    // Without storage the app starts at home.
  }
  location.reload()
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
  if (next) next.started = false
}

/** Whether a key of the open group was used, once: the group's page says "You're already in …". */
export function takeAlready(): boolean {
  const already = next?.already === true
  if (next) next.already = false
  return already
}
