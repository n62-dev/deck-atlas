import { expect, it } from 'vitest'
import { Arrival, Replay, type List, type Op, type Store } from './model'

/**
 * Hand-made stories, each delivered in every order to a phone that follows each rule, then everything once more. "same" means every order
 * gave the same; otherwise the distinct results. Names are made up.
 */
const isolde = 'players/A-isolde', tobin = 'players/A-tobin', caspian = 'players/A-caspian', ada = 'players/A-ada', ben = 'players/A-ben', cleo = 'players/A-cleo'
const make = (id: string, signer: string, time: number, record: string, fields: Record<string, unknown>, create?: true): Op => ({ id, signer, time, record, fields, ...(create && { create }) })
const players = [isolde, tobin, caspian, ada, ben, cleo].map((player, i) => make(`P${i}`, 'A', 1, player, { name: player.slice(10), mergedInto: null }, true))
const list = (version: number, phones: [string, string, number][], kept: string[] = [], dropped: string[] = []): List =>
  ({ version, phones: phones.map(([id, player, added]) => ({ id, player, added })), kept, dropped })

function orders<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items]
  return items.flatMap((item, i) => orders([...items.slice(0, i), ...items.slice(i + 1)]).map(rest => [item, ...rest]))
}

function results(make: (list: List) => Store, first: List, things: (List | Op)[], field: (view: Record<string, Record<string, unknown>>) => unknown) {
  const seen = new Set<string>()
  for (const order of orders(things)) {
    const store = make(first)
    for (const op of players) store.take(op)
    for (const thing of order) 'version' in thing ? store.takeList(thing) : store.take(thing)
    for (const thing of things) if (!('version' in thing)) store.take(thing)
    seen.add(JSON.stringify(field(store.view())))
  }
  return [...seen]
}

const deck = 'decks/T-deck', bdeck = 'decks/B-deck'
const stories: [string, List, (List | Op)[], (view: Record<string, Record<string, unknown>>) => unknown][] = [
  // owner-gap.md story 1: Isolde's phone was added on Tuesday (t=20); Tobin's phone, behind, gives her deck to Caspian on Wednesday (t=30).
  ['owner-gap 1: deck given away by a phone that hadn\'t heard', list(1, [['A', ada, 0], ['T', tobin, 0]]),
    [make('T1', 'T', 10, deck, { player: isolde, label: 'Tide', goneAt: null }, true), list(2, [['A', ada, 0], ['T', tobin, 0], ['I', isolde, 20]]),
      make('I1', 'I', 25, deck, { label: 'Isolde\'s' }), make('T2', 'T', 30, deck, { player: caspian })], view => view[deck]],
  // Story 2: the same phone deletes it for good.
  ['owner-gap 2: deleted for good by a phone that hadn\'t heard', list(1, [['A', ada, 0], ['T', tobin, 0]]),
    [make('T1', 'T', 10, deck, { player: isolde, label: 'Tide', goneAt: null }, true), list(2, [['A', ada, 0], ['T', tobin, 0], ['I', isolde, 20]]),
      make('T2', 'T', 30, deck, { goneAt: 30 })], view => view[deck]],
  // Story 3: Wren (here Isolde) hands her old phone on; her new phone is added on Saturday (t=40); Tobin, behind, edits on Sunday (t=50).
  ['owner-gap 3: answer taken back and given again', list(2, [['A', ada, 0], ['T', tobin, 0], ['I', isolde, 5]]),
    [make('T1', 'T', 1, deck, { player: isolde, label: 'Tide', goneAt: null }, true), make('I1', 'I', 6, deck, { label: 'old phone' }),
      list(3, [['A', ada, 0], ['T', tobin, 0]], ['P0', 'P1', 'P2', 'P3', 'P4', 'P5', 'T1', 'I1']), list(4, [['A', ada, 0], ['T', tobin, 0], ['J', isolde, 40]], ['P0', 'P1', 'P2', 'P3', 'P4', 'P5', 'T1', 'I1']),
      make('J1', 'J', 45, deck, { label: 'new phone' }), make('T2', 'T', 50, deck, { label: 'Tobin' })], view => view[deck]?.label],
  // A guest gets the app: Ben edits Isolde's deck after her phone was added, without having heard.
  ['guest becomes a member, edit by a phone that hadn\'t heard', list(1, [['A', ada, 0], ['B', ben, 0]]),
    [make('B1', 'B', 10, bdeck, { player: isolde, label: 'Tide', goneAt: null }, true), list(2, [['A', ada, 0], ['B', ben, 0], ['I', isolde, 20]]),
      make('B2', 'B', 30, bdeck, { label: 'Ben' })], view => view[bdeck]?.label],
  // Cleo's phone merges the guest Ben into Ada, whose phone made Ben's record.
  ['a guest merged by another phone', list(1, [['A', ada, 0], ['C', cleo, 0]]),
    [make('C1', 'C', 30, ben, { mergedInto: ada }), make('A9', 'A', 31, 'group/A', { name: 'x' }, true)], view => view[ben].mergedInto],
  // Ben's phone is stolen and removed at t=50 (with what the admin had); the thief signs an edit dated t=40.
  ['removed phone, backdated edit', list(1, [['A', ada, 0], ['B', ben, 0], ['I', isolde, 0]]),
    [make('B1', 'B', 10, bdeck, { player: ben, label: 'Ben', goneAt: null }, true), list(2, [['A', ada, 0], ['I', isolde, 0]], ['P0', 'P1', 'P2', 'P3', 'P4', 'P5', 'B1']),
      make('B2', 'B', 40, bdeck, { label: 'thief' })], view => view[bdeck]?.label],
  // Fresh start from a snapshot without Tobin's edit of t=30, though Tobin stays.
  ['Fresh start undoes an edit by a phone that stays', list(1, [['A', ada, 0], ['T', tobin, 0]]),
    [make('A1', 'A', 10, 'games/A-g', { note: 'good', winningMove: '' }, true), make('T1', 'T', 30, 'games/A-g', { note: 'wrong' }),
      list(2, [['A', ada, 0], ['T', tobin, 0]], ['P0', 'P1', 'P2', 'P3', 'P4', 'P5', 'A1'], ['T1'])], view => view['games/A-g']?.note],
]

it('tells the stories', () => {
  const rows = ['| Story | Judged on arrival (plan; no Fresh start) | Replay |', '|---|---|---|']
  for (const [name, first, things, field] of stories) {
    const [arrival, replay] = [results(l => new Arrival(l), first, things, field), results(l => new Replay(l), first, things, field)]
    const say = (r: string[]) => (r.length === 1 ? `same: ${r[0]}` : `**differs**: ${r.join(' / ')}`)
    rows.push(`| ${name} | ${say(arrival)} | ${say(replay)} |`)
    expect(replay).toHaveLength(1)
  }
  console.log(rows.join('\n'))
})
