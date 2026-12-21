import { mergeFinder } from '../core/merged-into'
import type { RemovedPhone } from '../crypto/list'
import type { Database } from './database'

/** Who is in the group, for its page (docs/members-design.md sections 1 and 8): people by name, once each, servers apart, and the devices that were removed. */

export interface Person {
  /** The player's record id after merges. */
  id: string
  name: string
  /** The ids of the person's devices on the list, to tell whether one is online. */
  phones: string[]
  /** This phone is one of them. */
  me: boolean
  admin: boolean
}

export interface Server {
  id: string
  label: string
}

export interface People {
  people: Person[]
  /** A green dot, never a person. */
  servers: Server[]
  /** The devices taken off the list, newest first: the signed list names them and says when. */
  removed: RemovedPhone[]
  adminName: string
}

/** The people of the list this phone holds; null without one. */
export async function readPeople(db: Database): Promise<People | null> {
  const list = (await db.list.get('current'))?.list
  if (!list) return null
  const [own, all] = [(await db.thisPhone())?.id, await db.players.toArray()]
  const find = mergeFinder(all)
  const byPlayer = new Map<string, Person>()
  const servers: Server[] = []
  for (const phone of list.phones) {
    if (phone.kind === 'server') {
      servers.push({ id: phone.id, label: phone.label })
      continue
    }
    const id = find(phone.player)
    const person = byPlayer.get(id) ?? { id, name: all.find(one => one.id === id)?.name ?? phone.name, phones: [], me: false, admin: false }
    person.phones.push(phone.id)
    person.me ||= phone.id === own
    person.admin ||= phone.id === list.admin.phone
    byPlayer.set(id, person)
  }
  const people = [...byPlayer.values()].sort((a, b) => a.name.localeCompare(b.name))
  return { people, servers, removed: [...list.removed].sort((a, b) => b.at - a.at), adminName: people.find(person => person.admin)?.name ?? '' }
}
