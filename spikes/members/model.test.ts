import { expect, it } from 'vitest'
import { Arrival, Replay, replay, type List, type Op, type Phone, type Store } from './model'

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

/** One random group history: honest phones act by what they know, one phone cheats, the admin adds, removes and starts afresh. */
function history(seed: number, steps: number) {
  const random = seeded(seed)
  let clock = 1000, serial = 0
  const all = { ops: [] as Op[], lists: [] as List[] }
  const happened = { became: 0, removed: 0, rollback: 0, moved: 0, gone: 0, backdated: 0, merged: 0 }
  const first: List = { version: 1, phones: [{ id: 'A', player: 'players/A-ada', added: 0 }], kept: [], dropped: [] }
  all.lists.push(first)
  const phones = new Map<string, { store: Replay; me: string; skew: number; gone: boolean }>()
  phones.set('A', { store: new Replay(first), me: 'players/A-ada', skew: 0, gone: false })
  /** An honest phone signs only what its own view allows (the app doesn't offer the rest); the cheat D signs anything. */
  const sign = (id: string, op: Omit<Op, 'id' | 'signer' | 'time'>, time?: number): Op | null => {
    const phone = phones.get(id)!
    const seen = phone.store.ops().filter(other => other.record === op.record).map(other => other.time + 1)
    const made: Op = { ...op, id: `${id}${++serial}`, signer: id, time: time ?? Math.max(clock + phone.skew, ...seen) }
    if (id !== 'D' && !replay([...phone.store.ops(), made], phone.store.list).counted.includes(made)) return null
    all.ops.push(made)
    phone.store.take(made)
    return made
  }
  const admin = phones.get('A')!
  for (const name of ['ada', 'ben', 'cleo', 'dora', 'emil']) sign('A', { record: `players/A-${name}`, create: true, fields: { name, mergedInto: null } })
  sign('A', { record: 'group/A', create: true, fields: { name: 'Table' } })
  const newList = (change: Partial<List>) => {
    const list = { ...admin.store.list, ...change, version: admin.store.list.version + 1 }
    all.lists.push(list)
    admin.store.takeList(list)
    return list
  }
  const snapshots: string[][] = []
  /** What the admin vouches for: the edits that make up a view. */
  const keep = (store: Replay) => [...replay(store.ops(), store.list).winners]

  for (let step = 0; step < steps; step++) {
    clock += 1 + Math.floor(random() * 10)
    const what = random()
    const id = pick(random, [...phones.keys()])
    const phone = phones.get(id)!
    const view = phone.store.view()
    const decks = Object.keys(view).filter(record => record.startsWith('decks/'))
    const games = Object.keys(view).filter(record => record.startsWith('games/'))
    const players = Object.keys(view).filter(record => record.startsWith('players/'))
    if (what < 0.35) {
      const other = phones.get(pick(random, [...phones.keys()]))!
      // Lists first, then edits; a removed phone isn't let in.
      for (const [a, b] of [[phone, other], [other, phone]]) if (!a.gone) b.store.takeList(a.store.list)
      const listed = (p: typeof phone) => [phone, other].every(q => q.store.list.phones.some(({ player, id }) => player === p.me && phones.get(id) === p))
      if (listed(phone) && listed(other)) {
        const [mine, theirs] = [phone.store.ops(), other.store.ops()]
        mine.forEach(op => other.store.take(op))
        theirs.forEach(op => phone.store.take(op))
      }
    } else if (what < 0.45) sign(id, { record: `decks/${id}-${serial}`, create: true, fields: { player: pick(random, players), label: `new${serial}`, bracket: 1, goneAt: null } })
    else if (what < 0.5) sign(id, { record: `games/${id}-${serial}`, create: true, fields: { result: serial, note: '', winningMove: '' } })
    else if (what < 0.72 && decks.length) {
      // Honest: only what its own view allows. The cheat D signs whatever it likes, also with an earlier date.
      const record = pick(random, decks)
      const kind = random()
      const fields: Record<string, unknown> = kind < 0.6 ? { [pick(random, ['label', 'bracket'])]: `v${serial}` } : kind < 0.85 ? { player: pick(random, players) } : { goneAt: clock }
      const cheats = id === 'D'
      const time = cheats && random() < 0.6 ? Math.floor(random() * clock) : undefined
      if (sign(id, { record, fields }, time)) {
        if ('player' in fields) happened.moved++
        if ('goneAt' in fields) happened.gone++
        if (time !== undefined) happened.backdated++
      }
    } else if (what < 0.76 && games.length) sign(id, { record: pick(random, games), fields: { [pick(random, ['note', 'winningMove'])]: `n${serial}` } })
    else if (what < 0.79) sign(id, { record: 'group/A', fields: { name: `t${serial}` } })
    else if (what < 0.81 && players.length > 2) {
      const guest = players.find(player => player !== phone.me && !phone.store.list.phones.some(other => other.player === player) && !view[player].mergedInto)
      if (guest) { sign(id, { record: guest, fields: { mergedInto: pick(random, players.filter(player => player !== guest)) } }); happened.merged++ }
    } else if (what < 0.87) {
      // A guest becomes a member, or a member gets a second phone.
      const name = ['B', 'C', 'D', 'E', 'F', 'G', 'H'].find(letter => !phones.has(letter))
      if (!name) continue
      const player = pick(random, Object.keys(admin.store.view()).filter(record => record.startsWith('players/')))
      const entry: Phone = { id: name, player, added: clock }
      phones.set(name, { store: new Replay(newList({ phones: [...admin.store.list.phones, entry] })), me: player, skew: Math.floor(random() * 41) - 20, gone: false })
      admin.store.ops().forEach(op => phones.get(name)!.store.take(op))
      happened.became++
    } else if (what < 0.9 && admin.store.list.phones.length > 2) {
      const out = pick(random, admin.store.list.phones.filter(other => other.id !== 'A'))
      const kept = keep(admin.store)
      const dropped = admin.store.ops().map(op => op.id).filter(op => !kept.includes(op))
      newList({ phones: admin.store.list.phones.filter(other => other !== out), kept, dropped: [...new Set([...admin.store.list.dropped, ...dropped])] })
      phones.get(out.id)!.gone = true
      happened.removed++
    } else if (what < 0.92 && snapshots.length) {
      // Fresh start from an old snapshot: what came later is undone, though its signers stay.
      const kept = pick(random, snapshots).filter(op => admin.store.ops().some(other => other.id === op))
      const dropped = admin.store.ops().map(op => op.id).filter(op => !kept.includes(op))
      newList({ kept, dropped: [...new Set([...admin.store.list.dropped, ...dropped])] })
      happened.rollback++
    } else snapshots.push(keep(admin.store))
  }
  return { all, phones, happened }
}
/** A new phone that gets everything in this order, and everything once more when it has all lists, as at the next connects. */
function observe(make: (list: List) => Store, random: Random, lists: List[], ops: Op[], again: boolean): string {
  const store = make(lists[0])
  for (const thing of shuffled(random, [...lists.slice(1), ...ops])) 'version' in thing ? store.takeList(thing) : store.take(thing)
  if (again) for (let round = 0; round < 3; round++) for (const op of shuffled(random, ops)) store.take(op)
  return JSON.stringify(store.view())
}

const RUNS = Number(process.env.RUNS ?? 2000), ORDERS = 20

it('replay: the same on every phone, whatever arrived first', () => {
  const total = { became: 0, removed: 0, rollback: 0, moved: 0, gone: 0, backdated: 0, merged: 0, ops: 0, orders: 0 }
  for (let seed = 1; seed <= RUNS; seed++) {
    const { all, phones, happened } = history(seed, 80)
    const random = seeded(seed + 1e6)
    const results = new Set(Array.from({ length: ORDERS }, () => observe(list => new Replay(list), random, all.lists, all.ops, true)))
    expect(results.size, `seed ${seed}`).toBe(1)
    for (const [name, count] of Object.entries(happened)) total[name as 'ops'] += count
    total.ops += all.ops.length
    total.orders += ORDERS
    // The phones themselves, once each has met each other twice.
    const left = [...phones.values()].filter(phone => !phone.gone)
    for (let round = 0; round < 2; round++) for (const a of left) for (const b of left) { b.store.takeList(a.store.list); a.store.takeList(b.store.list); a.store.ops().forEach(op => b.store.take(op)); b.store.ops().forEach(op => a.store.take(op)) }
    expect(new Set(left.map(phone => JSON.stringify(phone.store.view()))).size, `phones, seed ${seed}`).toBe(1)
  }
  console.log('replay', JSON.stringify(total))
})

it('the plan as written: judged on arrival', () => {
  let differ = 0, smallest: { ops: Op[]; lists: List[]; views: string[] } | undefined
  for (let seed = 1; seed <= RUNS; seed++) {
    const { all } = history(seed, 80)
    const random = seeded(seed + 1e6)
    if (new Set(Array.from({ length: ORDERS }, () => observe(list => new Arrival(list), random, all.lists, all.ops, true))).size > 1) differ++
  }
  // The smallest history that differs, for the report.
  for (let seed = 1; seed <= 20000; seed++) {
    const { all } = history(seed, 12)
    const random = seeded(seed)
    const views = [...new Set(Array.from({ length: ORDERS }, () => observe(list => new Arrival(list), random, all.lists, all.ops, true)))]
    const size = all.ops.length + all.lists.length
    if (views.length > 1 && (!smallest || size < smallest.ops.length + smallest.lists.length)) smallest = { ...all, views }
  }
  console.log(`arrival: ${differ} of ${RUNS} histories end differently`)
  const line = (op: Op) => `${op.id} t${op.time} ${op.record}${op.create ? ' create' : ''} ${JSON.stringify(op.fields)}`
  console.log([...smallest!.lists.map(list => `list ${list.version}: ${list.phones.map(phone => `${phone.id}=${phone.player}@${phone.added}`).join(' ')} kept ${list.kept.length} dropped ${list.dropped.length}`),
    ...smallest!.ops.filter(op => !op.record.startsWith('players/') || !op.create).map(line), ...smallest!.views].join('\n'))
  expect(differ).toBeGreaterThan(0)
})
