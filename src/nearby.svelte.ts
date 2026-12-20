import { db, ownPhone } from './db/database'
import { currentList } from './db/members-database'
import { linkGroup, session } from './members-link'

/**
 * Sharing with the phones of the group when they are online: how many are connected, whether it has only just started looking, whether one sent something that
 * this version can't read, and whether this phone was taken off the list.
 */
export const nearby = $state({ phones: 0, searching: false, outdated: false, removed: false })

/** How long "Searching…" shows after the start (or Search again, which loads the page anew): phones usually meet within a few seconds. */
const SEARCHING = 8000

// Connected for as long as this phone is in a group: the group is chosen at the start, and another one starts the app anew.
void (async () => {
  if (!(await currentList(db))) return
  nearby.searching = true
  setTimeout(() => (nearby.searching = false), SEARCHING)
  const link = await linkGroup(db, await ownPhone, {
    events: {
      onProblem: () => (nearby.outdated = true),
      onOnline: phones => (nearby.phones = phones.length),
      onRemoved: () => ((nearby.removed = true), (nearby.phones = 0)),
    },
  })
  session.link = link
  db.saved.add(ids => void link.share(ids).catch(() => {}))
})().catch(error => console.error('Sharing is not available', error))
