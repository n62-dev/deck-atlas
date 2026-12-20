/**
 * A model of signed edits, the member list and Fresh start, small enough to try in many random orders. No cryptography: an edit's `signer`
 * is always true here, because nobody can sign as someone else. Two rules are compared:
 * - `Arrival`: the plan as written (section 3): an edit is judged when it arrives, and only the winner of each field is kept.
 * - `Replay`: every edit is kept; what counts is worked out from all of them, in the order of their times, with the newest list.
 */
export interface Op {
  id: string
  record: string
  signer: string
  time: number
  /** The first edit of a record. A record's id contains its maker (in the app: a hash of signer and a random number), so nobody else can make it. */
  create?: true
  fields: Record<string, unknown>
}
export interface Phone { id: string; player: string; added: number }
/** `kept`: what the admin vouched for at the last removal or Fresh start. `dropped`: what was undone there, though its signer stays. */
export interface List { version: number; phones: Phone[]; kept: string[]; dropped: string[] }
export type Rec = { fields: Record<string, unknown> }
export type View = Record<string, Record<string, unknown>>

const kindOf = (record: string) => record.split('/')[0]
const EDITABLE_IN_GAMES = ['winningMove', 'note']
const find = (view: Map<string, Rec>, player: unknown): string => {
  const seen = new Set<string>()
  let at = player as string
  for (let next = at; next && !seen.has(next); next = view.get(next)?.fields.mergedInto as string) { seen.add(next); at = next }
  // A circle: the smallest id, as `mergeFinder` does.
  const next = view.get(at)?.fields.mergedInto as string
  if (next && seen.has(next)) {
    const circle = [at]
    for (let on = next; on !== at; on = view.get(on)!.fields.mergedInto as string) circle.push(on)
    return circle.sort()[0]
  }
  return at
}

/** May this edit be made, with the list and what came before it? */
function mayMake(op: Op, view: Map<string, Rec>, list: List): boolean {
  const record = view.get(op.record)
  if (op.create) return !record && op.record.includes(op.signer)
  if (!record) return false
  const kind = kindOf(op.record)
  if (kind === 'games') return Object.keys(op.fields).every(name => EDITABLE_IN_GAMES.includes(name))
  if (kind === 'group') return true
  const owner = find(view, kind === 'decks' ? record.fields.player : op.record)
  const mine = list.phones.find(phone => phone.id === op.signer)
  const isOwner = mine !== undefined && find(view, mine.player) === owner
  if (record.fields.goneAt) return false
  if ('goneAt' in op.fields) return isOwner
  return isOwner || !list.phones.some(phone => phone.added <= op.time && find(view, phone.player) === owner)
}

export const inOrder = (a: Op, b: Op) => a.time - b.time || (a.id < b.id ? -1 : 1)

/** All edits, in the order of their times, each one checked against what came before it. Returns also which ones counted. */
export function replay(ops: Iterable<Op>, list: List): { view: View; counted: Op[]; winners: Set<string> } {
  const [kept, dropped, listed] = [new Set(list.kept), new Set(list.dropped), new Set(list.phones.map(phone => phone.id))]
  const view = new Map<string, Rec>()
  const counted: Op[] = []
  const last = new Map<string, string>()
  const makers = new Set<string>()
  for (const op of [...ops].sort(inOrder)) {
    if (!kept.has(op.id) && (dropped.has(op.id) || !listed.has(op.signer) || !mayMake(op, view, list))) continue
    if (!op.create && !view.has(op.record)) continue
    const record = view.get(op.record) ?? { fields: {} }
    view.set(op.record, { fields: { ...record.fields, ...op.fields } })
    for (const name of Object.keys(op.fields)) last.set(`${op.record} ${name}`, op.id)
    if (op.create) makers.add(op.id)
    counted.push(op)
  }
  const sorted = [...view].sort(([a], [b]) => (a < b ? -1 : 1))
  return {
    view: Object.fromEntries(sorted.map(([id, { fields }]) => [id, Object.fromEntries(Object.entries(fields).sort(([a], [b]) => (a < b ? -1 : 1)))])),
    counted, winners: new Set([...last.values(), ...makers]),
  }
}

export interface Store {
  list: List
  takeList(list: List): void
  take(op: Op): void
  ops(): Op[]
  view(): View
}

export class Replay implements Store {
  #ops = new Map<string, Op>()
  #sets!: { kept: Set<string>; dropped: Set<string>; listed: Set<string> }
  constructor(public list: List) { this.#index() }
  #index() {
    this.#sets = { kept: new Set(this.list.kept), dropped: new Set(this.list.dropped), listed: new Set(this.list.phones.map(phone => phone.id)) }
  }
  #acceptable = (op: Op) => this.#sets.kept.has(op.id) || (this.#sets.listed.has(op.signer) && !this.#sets.dropped.has(op.id))
  takeList(list: List) {
    if (list.version <= this.list.version) return
    this.list = list
    this.#index()
    for (const op of this.#ops.values()) if (!this.#acceptable(op)) this.#ops.delete(op.id)
  }
  /** Left out if its signer isn't on the list this phone has; it comes again once the lists are the same. */
  take(op: Op) { if (this.#acceptable(op)) this.#ops.set(op.id, op) }
  ops() { return [...this.#ops.values()] }
  view() { return replay(this.#ops.values(), this.list).view }
}

/** The plan as written: judged on arrival with the list and the record as they are then; per field the owner's edit wins, then the newest. */
export class Arrival implements Store {
  #records = new Map<string, Map<string, { value: unknown; op: Op; since: number }>>()
  constructor(public list: List) {}
  takeList(list: List) { if (list.version > this.list.version) this.list = list }
  #current(): Map<string, Rec> {
    return new Map([...this.#records].map(([id, fields]) => [id, { fields: Object.fromEntries([...fields].map(([name, { value }]) => [name, value])) }]))
  }
  #byOwner(op: Op, view: Map<string, Rec>) {
    const record = view.get(op.record)
    const player = this.list.phones.find(phone => phone.id === op.signer)?.player
    return kindOf(op.record) !== 'games' && player !== undefined && find(view, player) === find(view, kindOf(op.record) === 'decks' ? (record?.fields.player ?? op.fields.player) : op.record)
  }
  take(op: Op) {
    const view = this.#current()
    if (!this.list.phones.some(phone => phone.id === op.signer)) return
    if (!op.create && !mayMake(op, view, this.list)) return
    const fields = this.#records.get(op.record) ?? new Map()
    this.#records.set(op.record, fields)
    const moves = !op.create && 'player' in op.fields
    for (const [name, value] of Object.entries(op.fields)) {
      const [mine, since] = [fields.get(name), moves ? op.time : 0]
      const rank = mine && (since - mine.since || Number(this.#byOwner(op, view)) - Number(this.#byOwner(mine.op, view)) || op.time - mine.op.time || (op.id > mine.op.id ? 1 : -1))
      if (!mine || rank! > 0) fields.set(name, { value, op, since })
    }
  }
  ops() { return [...new Set([...this.#records.values()].flatMap(fields => [...fields.values()].map(({ op }) => op)))] }
  view(): View {
    return Object.fromEntries([...this.#current()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, { fields }]) => [id, Object.fromEntries(Object.entries(fields).sort(([a], [b]) => (a < b ? -1 : 1)))]))
  }
}
