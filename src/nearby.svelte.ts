import { db, live, openPhone } from './db/database'
import { currentList } from './db/members-database'
import { linkGroup, session } from './members-link'
import { settleAdmin } from './members-handover'

/**
 * Sharing with the phones of the group when they are online: how many are connected, whether it has only just started looking, whether one sent something that
 * this version can't read, and whether this phone was taken off the list.
 */
export const nearby = $state({ phones: 0, searching: false, outdated: false, unreachable: false, removed: false, online: [] as string[], added: [] as string[] })

/** How long "Searching…" shows after the start (or Search again, which loads the page anew): phones usually meet within a few seconds. */
const SEARCHING = 8000

// Connected for as long as this phone is in a group: the group is chosen at the start, and another one starts the app anew.
void (async () => {
  if (!(await currentList(db))) return
  nearby.searching = true
  setTimeout(() => (nearby.searching = false), SEARCHING)
  const phone = await openPhone()
  const link = await linkGroup(db, phone, {
    events: {
      onProblem: () => (nearby.outdated = true),
      // Another tab of this phone is on the line too, with this phone's id: not another phone.
      onOnline: phones => {
        nearby.online = [...new Set(phones.filter(id => id !== phone.id))]
        nearby.phones = nearby.online.length
        if (nearby.phones) nearby.unreachable = false
      },
      onUnreachable: () => (nearby.unreachable = nearby.phones === 0),
      onRemoved: () => ((nearby.removed = true), (nearby.phones = 0)),
    },
  })
  session.link = link
  // The admin after a handover or the recovery code: the gift and the group record are made again by this device (docs/members-design.md section 1).
  // A removal that was left without its secret gets it here (review F11): the connection then moves to the new room.
  const settle = () => void settleAdmin(db, phone).then(async did => void (did && (await link.moveToNewestSecret()))).catch(error => console.error('Taking over as admin', error))
  settle()
  // Another tab of this phone took in a new list (a device added, one removed): this tab's connection has to hear the room again with it.
  let held = (await currentList(db))?.version
  live(async () => (await currentList(db))?.version).subscribe(version => {
    if (version === held) return
    held = version
    void link.refresh().catch(() => {})
    settle()
  })
  // A device that comes onto the list while this phone looks: Settings says "Tobin was added" for a moment (a toast, which clears it).
  // Not on the admin's device: only it adds, and its own screen says so once the new device has the group, which is later than the list.
  let known: Set<string> | undefined
  live(async () => {
    const list = await currentList(db)
    return { isAdmin: list?.admin.phone === phone.id, phones: (list?.phones ?? []).map(({ id, name, kind, label }) => ({ id, name, kind, label })) }
  }).subscribe(now => {
    if (!now) return
    const { isAdmin, phones } = now
    // Someone was taken off the list: what was said about who came is old.
    if (known && [...known].some(id => !phones.some(one => one.id === id))) nearby.added = []
    if (known && !isAdmin) for (const one of phones) if (!known.has(one.id)) nearby.added.push(one.kind === 'server' ? `${one.label}, a server,` : one.name)
    known = new Set(phones.map(({ id }) => id))
  })
  db.saved.add(ids => void link.share(ids).catch(() => {}))
})().catch(error => console.error('Sharing is not available', error))
