import { expect, it } from 'vitest'
import { edit, list, PhoneStore, type List } from './replay-phones'
import { MAX_AHEAD, replay, type Edit } from './replay'
import { GROUP_ID } from './records'

/**
 * Random group histories, each delivered in many random orders: the records must be the same every time. A port of the trial in
 * spikes/members/model.test.ts (2000 of 2000 agreed there), with the app's real fields and rules. Made-up data only.
 * `RUNS=2000 npm test -- replay-random` tries as many histories as the trial did.
 */
const RUNS = Number(process.env.RUNS ?? 150)
const ORDERS = Number(process.env.ORDERS ?? 8)
const START = 1_800_000_000_000
const RESULT = { type: 'free-for-all', seats: [0, 1].map(side => ({ player: 'players/a', deck: 'decks/a', side })), winners: [0], firstSeat: null, direction: null }

/** Random numbers that are the same for the same seed. */
function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}
type Random = ReturnType<typeof seeded>
const pick = <T>(random: Random, from: T[]) => from[Math.floor(random() * from.length)]
const shuffled = <T>(random: Random, from: T[]) => {
  const all = [...from]
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]] }
  return all
}

const happenedAtStart = () => ({ became: 0, removed: 0, rollback: 0, moved: 0, gone: 0, backdated: 0, future: 0, forged: 0, merged: 0, waiting: 0, added: 0, undone: 0 })

/** One random history: honest phones sign only what the rules let them, the phone D cheats, the admin A adds, removes and starts afresh. */
function history(seed: number, steps: number) {
  const random = seeded(seed)
  let clock = START, serial = 0
  const all = { edits: [] as Edit[], lists: [] as List[] }
  const happened = happenedAtStart()
  const firstList = list(1, [['A', 'players/A.ada', 0]])
  all.lists.push(firstList)
  const phones = new Map<string, { store: PhoneStore; me: string; skew: number; gone: boolean }>()
  const now = () => clock
  phones.set('A', { store: new PhoneStore(firstList, now), me: 'players/A.ada', skew: 0, gone: false })
  const admin = phones.get('A')!
  const sees = (id: string) => phones.get(id)!.store

  /** An honest phone signs only what its own view allows (the app doesn't offer the rest); the cheat D signs anything. */
  const sign = (id: string, record: string, fields: Edit['fields'], time?: number, create?: true): Edit | null => {
    const store = sees(id)
    const seen = store.edits().filter(other => other.record === record).map(other => other.time + 1)
    const made = edit(`${id}${++serial}`, id, time ?? Math.max(clock + phones.get(id)!.skew, ...seen), record, fields, create)
    if (id !== 'D' && !replay([...store.edits(), made], store.list, now()).counted.includes(made)) return null
    all.edits.push(made)
    store.take(made)
    return made
  }
  for (const name of ['ada', 'ben', 'cleo', 'dora', 'emil']) sign('A', `players/A.${name}`, { name }, undefined, true)
  sign('A', GROUP_ID, { name: 'Table' }, undefined, true)
  const newList = (change: Partial<List>) => {
    const next = { ...admin.store.list, ...change, version: admin.store.list.version + 1 }
    all.lists.push(next)
    admin.store.takeList(next)
    return next
  }
  const snapshots: string[][] = []
  /** What the admin vouches for: the edits that make up what counts. */
  const keep = (store: PhoneStore) => [...store.result().winners]

  for (let step = 0; step < steps; step++) {
    clock += (1 + Math.floor(random() * 10)) * 1000
    const what = random()
    const id = pick(random, [...phones.keys()])
    const phone = phones.get(id)!
    const records = phone.store.result().records
    const decks = Object.keys(records).filter(record => record.startsWith('decks/'))
    const games = Object.keys(records).filter(record => record.startsWith('games/'))
    const players = Object.keys(records).filter(record => record.startsWith('players/'))
    if (what < 0.35) {
      const other = phones.get(pick(random, [...phones.keys()]))!
      // Lists first, then edits; a removed phone isn't let in.
      for (const [a, b] of [[phone, other], [other, phone]]) if (!a.gone) b.store.takeList(a.store.list)
      const listed = (p: typeof phone) => [phone, other].every(q => q.store.list.phones.some(({ player, id }) => player === p.me && phones.get(id) === p))
      if (listed(phone) && listed(other)) {
        const [mine, theirs] = [phone.store.edits(), other.store.edits()]
        mine.forEach(one => other.store.take(one))
        theirs.forEach(one => phone.store.take(one))
      }
    } else if (what < 0.45) sign(id, `decks/${id}.${serial}`, { player: pick(random, players), commander: `c${serial}`, label: `new${serial}`, bracket: 1, goneAt: null }, undefined, true)
    else if (what < 0.5) sign(id, `games/${id}.${serial}`, { result: RESULT, playedAt: clock, note: '', winningMove: '' }, undefined, true)
    else if (what < 0.72 && decks.length) {
      const record = pick(random, decks)
      const kind = random()
      const fields: Record<string, unknown> = kind < 0.6 ? { [pick(random, ['label', 'commander'])]: `v${serial}` } : kind < 0.85 ? { player: pick(random, players) } : { goneAt: clock }
      const cheats = id === 'D'
      // The cheat also dates an edit before it was made, or more than a day ahead.
      const time = cheats && random() < 0.6 ? (random() < 0.7 ? START + Math.floor(random() * (clock - START)) : clock + MAX_AHEAD + Math.floor(random() * 400 - 100) * 1000) : undefined
      if (sign(id, record, fields, time)) {
        if ('player' in fields) happened.moved++
        if ('goneAt' in fields) happened.gone++
        if (time !== undefined) time < clock ? happened.backdated++ : time > clock + MAX_AHEAD && happened.future++
      }
    } else if (what < 0.76 && games.length) {
      // The cheat also "makes" a game that someone else made, under the same id.
      if (id === 'D' && random() < 0.4) { sign(id, pick(random, games), { result: RESULT, playedAt: clock, note: 'forged', winningMove: '' }, undefined, true); happened.forged++ }
      else sign(id, pick(random, games), { [pick(random, ['note', 'winningMove'])]: `n${serial}` })
    } else if (what < 0.79) sign(id, GROUP_ID, { name: `t${serial}` })
    else if (what < 0.81 && players.length > 2) {
      const guest = players.find(player => player !== phone.me && !phone.store.list.phones.some(other => other.player === player) && !records[player].mergedInto)
      if (guest) { sign(id, guest, { mergedInto: pick(random, players.filter(player => player !== guest)) }); happened.merged++ }
    } else if (what < 0.87) {
      // A guest becomes a member, or a member gets a second phone.
      const name = ['B', 'C', 'D', 'E', 'F', 'G', 'H'].find(letter => !phones.has(letter))
      if (!name) continue
      const player = pick(random, Object.keys(admin.store.result().records).filter(record => record.startsWith('players/')))
      const next = newList({ phones: [...admin.store.list.phones, { id: name, player, added: clock }] })
      phones.set(name, { store: new PhoneStore(next, now), me: player, skew: (Math.floor(random() * 41) - 20) * 1000, gone: false })
      admin.store.edits().forEach(one => phones.get(name)!.store.take(one))
      happened.became++
    } else if (what < 0.9 && admin.store.list.phones.length > 2) {
      const out = pick(random, admin.store.list.phones.filter(other => other.id !== 'A'))
      // Last night's game: the phone made an edit that reached another phone but not the admin before it was removed.
      const holders = admin.store.list.phones.filter(other => other.id !== 'A' && other !== out)
      const mine = Object.keys(sees(out.id).result().records).filter(record => record.startsWith('decks/'))
      if (holders.length && mine.length && random() < 0.6) {
        const made = sign(out.id, pick(random, mine), { label: `late${serial}` })
        if (made) sees(pick(random, holders).id).take(made)
      }
      const kept = keep(admin.store)
      const dropped = admin.store.edits().map(one => one.id).filter(one => !kept.includes(one))
      newList({ phones: admin.store.list.phones.filter(other => other !== out), removed: [...(admin.store.list.removed ?? []), out.id], kept, dropped: [...new Set([...admin.store.list.dropped, ...dropped])] })
      phones.get(out.id)!.gone = true
      happened.removed++
    } else if (what < 0.91 && admin.store.waiting().length) {
      // What a removed phone made that the admin hadn't got (it reached the admin from a phone that held it): all of it kept, or all dropped, as a list change.
      const ids = admin.store.waiting().filter(one => !admin.store.list.dropped.includes(one.id)).map(one => one.id)
      happened.waiting += ids.length
      if (random() < 0.5) { newList({ kept: [...admin.store.list.kept, ...ids] }); happened.added++ }
      else { newList({ dropped: [...admin.store.list.dropped, ...ids] }); happened.undone++ }
    } else if (what < 0.92 && snapshots.length) {
      // Fresh start from an old snapshot: what came later is undone, though its signers stay.
      const kept = pick(random, snapshots).filter(one => admin.store.edits().some(other => other.id === one))
      const dropped = admin.store.edits().map(one => one.id).filter(one => !kept.includes(one))
      newList({ kept, dropped: [...new Set([...admin.store.list.dropped, ...dropped])] })
      happened.rollback++
    } else snapshots.push(keep(admin.store))
  }
  return { all, phones, happened, now }
}

/** A new phone that gets everything in this order, and everything once more when it has all lists, as at the next connects. */
function observe(random: Random, lists: List[], edits: Edit[], now: () => number): string {
  const store = new PhoneStore(lists[0], now)
  for (const thing of shuffled(random, [...lists.slice(1), ...edits])) 'version' in thing ? store.takeList(thing) : store.take(thing)
  for (let round = 0; round < 3; round++) for (const one of shuffled(random, edits)) store.take(one)
  return JSON.stringify(store.result().records)
}

it('replays to the same records in every order, with owners changing, deletes for good, merges, guests becoming members, removals, waiting edits kept or dropped, Fresh starts and a cheating phone', () => {
  const total = { ...happenedAtStart(), edits: 0, orders: 0 }
  for (let seed = 1; seed <= RUNS; seed++) {
    const { all, phones, happened, now } = history(seed, 80)
    const random = seeded(seed + 1e6)
    const results = new Set(Array.from({ length: ORDERS }, () => observe(random, all.lists, all.edits, now)))
    expect(results.size, `seed ${seed}`).toBe(1)
    for (const [name, count] of Object.entries(happened)) total[name as 'edits'] += count
    total.edits += all.edits.length
    total.orders += ORDERS
    // The phones themselves, once each has met each other twice.
    const left = [...phones.values()].filter(phone => !phone.gone)
    for (let round = 0; round < 2; round++) {
      for (const a of left) for (const b of left) { b.store.takeList(a.store.list); a.store.takeList(b.store.list); a.store.edits().forEach(one => b.store.take(one)); b.store.edits().forEach(one => a.store.take(one)) }
    }
    expect(new Set(left.map(phone => JSON.stringify(phone.store.result().records))).size, `phones, seed ${seed}`).toBe(1)
  }
  console.log('replay', JSON.stringify(total))
  // The histories really did all of it.
  for (const name of ['became', 'removed', 'rollback', 'moved', 'gone', 'backdated', 'future', 'forged', 'merged', 'waiting', 'added', 'undone'] as const) expect(total[name], name).toBeGreaterThan(0)
}, 600_000)
