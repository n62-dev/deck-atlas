import { signEdit, type StoredEdit } from '../crypto/edit'
import { addPhone, bodyOf, nextList, type MemberList } from '../crypto/list'
import { DAY, GROUP, makeUpGroup, sent, type MadeUpPhone } from '../crypto/made-up-list'
import { MembersDatabase } from './members-database'
import { firstList, takeEdits, takeList } from './members-store'

/** For tests only: a made-up group of Ada (admin), Ben, Cleo (not yet added) and a database for one phone of it. Nothing here is anybody's. */

export const NOW = DAY + 1_000_000
export const at = (seconds: number) => DAY + 10_000 + seconds * 1000
export const RESULT = { type: 'free-for-all', seats: [0, 1].map(side => ({ player: 'players/a', deck: 'decks/a', side })), winners: [0], firstSeat: null, direction: null }

export async function aMembersGroup() {
  const g = await makeUpGroup()
  const db = new MembersDatabase(crypto.randomUUID())
  const first = (await firstList(db, sent(await g.signAsAdmin(g.body)), NOW))!
  const player = (phone: MadeUpPhone) => `players/${phone.id}.1`
  const deck = (phone: MadeUpPhone, n = 1) => `decks/${phone.id}.${n}`
  /** The first edit of a record: `kind/<phone id>.<n>`. Through JSON, as it arrives from another phone. */
  const make = async (phone: MadeUpPhone, kind: 'players' | 'decks' | 'games', n: number, time: number, fields: Record<string, unknown>) =>
    sent(await signEdit(phone.keys, { group: GROUP, record: `${kind}/${phone.id}.${n}`, time, fields, create: true })) as StoredEdit
  const change = async (phone: MadeUpPhone, record: string, time: number, fields: Record<string, unknown>) =>
    sent(await signEdit(phone.keys, { group: GROUP, record, time, fields })) as StoredEdit
  const makePlayer = (phone: MadeUpPhone, name: string, time = at(1)) => make(phone, 'players', 1, time, { name })
  const makeDeck = (phone: MadeUpPhone, time = at(2), fields = {}) => make(phone, 'decks', 1, time, { player: player(phone), commander: 'Made-up Commander', label: 'Tide', ...fields })
  /** The admin takes the next list: adds Cleo's phone. */
  const addCleo = async (): Promise<MemberList> => (await takeList(db, sent(await g.signAsAdmin(addPhone(bodyOf((await db.list.get('current'))!.list), { ...g.cleo.entry, added: at(5) }))), NOW))!
  const takeNext = async (changes: Parameters<typeof nextList>[1]) =>
    takeList(db, sent(await g.signAsAdmin(nextList(bodyOf((await db.list.get('current'))!.list), changes))), NOW)
  return { g, db, first, player, deck, make, change, makePlayer, makeDeck, addCleo, takeNext, take: (edits: unknown[]) => takeEdits(db, edits, NOW) }
}
