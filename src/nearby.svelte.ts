import { db, live } from './db/database'
import { everything, onSaved, receive } from './db/receive'
import { connect, type Connection } from './sync/connection'

/** Sharing with phones on the same Wi-Fi: how many are connected, and whether one sent something that this version can't read. */
export const nearby = $state({ phones: 0, outdated: false })

let groupKey: string | undefined
let connection: Promise<Connection> | undefined

// Connected for as long as this phone is in a group.
live(async () => (await db.own.get('own'))?.key).subscribe(key => {
  if (key === groupKey) return
  groupKey = key
  void connection?.then(old => old.leave())
  nearby.phones = 0
  nearby.outdated = false
  connection = key ? join(key) : undefined
  connection?.catch(error => console.error('Sharing over Wi-Fi is not available', error))
})

onSaved(db, records => void connection?.then(current => current.send(records)))

function join(key: string): Promise<Connection> {
  return connect(key, {
    everything: () => everything(db),
    receive: records =>
      db.transaction('rw', db.tables, async () => {
        // Something may still arrive after leaving, and must not end up in the next group.
        if ((await db.own.get('own'))?.key !== key) return
        if ((await receive(db, records)).unreadable) nearby.outdated = true
      }),
    onProblem: () => (nearby.outdated = true),
    onPhones: count => {
      if (key === groupKey) nearby.phones = count
    },
  })
}
