import { db, live } from './db/database'
import { inPieces, onSaved, receive } from './db/receive'
import { connect, PIECE, type Connection } from './sync/connection'

/**
 * Sharing with phones on Wi-Fi, the same or another: how many are connected, whether it has only just started looking, and whether one sent something
 * that this version can't read.
 */
export const nearby = $state({ phones: 0, searching: false, outdated: false })

/** How long "Searching…" shows after the start (or Search again, which loads the page anew): phones usually meet within a few seconds. */
const SEARCHING = 8000

let groupKey: string | undefined
let connection: Promise<Connection> | undefined
let searching: ReturnType<typeof setTimeout> | undefined

// Connected for as long as this phone is in a group.
live(async () => (await db.getOwn())?.key).subscribe(key => {
  if (key === groupKey) return
  groupKey = key
  void connection?.then(old => old.leave())
  nearby.phones = 0
  nearby.outdated = false
  clearTimeout(searching)
  nearby.searching = key !== undefined
  searching = setTimeout(() => (nearby.searching = false), SEARCHING)
  connection = key ? join(key) : undefined
  connection?.catch(error => console.error('Sharing over Wi-Fi is not available', error))
})

onSaved(db, records => void connection?.then(current => current.send(records)))

function join(key: string): Promise<Connection> {
  return connect(key, {
    everything: () => inPieces(db, PIECE),
    receive: records =>
      db.transaction('rw', db.tables, async () => {
        // Something may still arrive after leaving, and must not end up in the next group.
        if ((await db.getOwn())?.key !== key) return
        if ((await receive(db, records)).unreadable) nearby.outdated = true
      }),
    onProblem: () => (nearby.outdated = true),
    onPhones: count => {
      if (key === groupKey) nearby.phones = count
    },
  })
}
