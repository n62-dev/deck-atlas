import { expect, it } from 'vitest'
import { edit, list, PhoneStore, type List } from './replay-phones'
import { MAX_AHEAD, MAX_AHEAD_CREATE, replay, winnersOfPlayer, type Edit } from './replay'
import { GROUP_ID } from './records'
import { makerOf, newRecordId } from './record-ids'

// Made-up names and data. Times are in seconds after a day in December 2026, written as `at(n)`.
const DAY = 1_800_000_000_000
const at = (seconds: number) => DAY + seconds * 1000
const NOW = at(1000)
const RESULT = { type: 'free-for-all', seats: [0, 1].map(side => ({ player: 'players/a', deck: 'decks/a', side })), winners: [0], firstSeat: null, direction: null }

const [isolde, tobin, caspian, ada, ben, cleo] = ['isolde', 'tobin', 'caspian', 'ada', 'ben', 'cleo'].map(name => `players/A.${name}`)
const players = [isolde, tobin, caspian, ada, ben, cleo].map((player, i) => edit(`P${i}`, 'A', at(1), player, { name: player.slice(10) }, true))
const PLAYER_IDS = players.map(({ id }) => id)
const makeDeck = (id: string, signer: string, time: number, record: string, player: string, extra = {}) =>
  edit(id, signer, time, record, { player, commander: 'Made-up Commander', label: 'Tide', ...extra }, true)
const first = list(1, [['A', ada, 0], ['T', tobin, 0]])
const result = (edits: Edit[], now = NOW, on: List = first) => replay([...players, ...edits], on, now).records

/** Every order of a few things; `orders([1, 2, 3])` is six. */
function orders<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items]
  return items.flatMap((item, i) => orders([...items.slice(0, i), ...items.slice(i + 1)]).map(rest => [item, ...rest]))
}

/** Each order delivered to a phone that follows the rules, then everything once more as at the next connect: all must end the same. */
function everywhere(start: List, things: (List | Edit)[], now = NOW) {
  const seen = new Set<string>()
  for (const order of orders(things)) {
    const store = new PhoneStore(start, () => now)
    for (const thing of [...players, ...order, ...things.filter((thing): thing is Edit => !('version' in thing))]) 'version' in thing ? store.takeList(thing) : store.take(thing)
    for (const thing of things) if ('version' in thing) store.takeList(thing)
    for (const thing of things) if (!('version' in thing)) store.take(thing)
    seen.add(JSON.stringify(store.result().records))
  }
  expect(seen.size, 'the same in every order').toBe(1)
  return JSON.parse([...seen][0]) as Record<string, Record<string, unknown>>
}

const deck = 'decks/T.deck', bdeck = 'decks/B.deck'

// docs/owner-gap.md, story 1: Isolde's phone was added on Tuesday (t=20); Tobin's phone, behind, gives her deck to Caspian on Wednesday (t=30).
it('owner-gap 1: a deck given away by a phone that had not heard stays with its owner', () => {
  const records = everywhere(first, [
    makeDeck('T1', 'T', at(10), deck, isolde), list(2, [['A', ada, 0], ['T', tobin, 0], ["I", isolde, at(20)]], ['T1']),
    edit('I1', 'I', at(25), deck, { label: 'Isolde\'s' }), edit('T2', 'T', at(30), deck, { player: caspian }),
  ])
  expect(records[deck]).toMatchObject({ player: isolde, label: 'Isolde\'s' })
})

// Story 2: the same phone deletes it for good.
it('owner-gap 2: a deck deleted for good by a phone that had not heard is not deleted', () => {
  const records = everywhere(first, [
    makeDeck('T1', 'T', at(10), deck, isolde), list(2, [['A', ada, 0], ['T', tobin, 0], ['I', isolde, at(20)]], ['T1']), edit('T2', 'T', at(30), deck, { goneAt: at(30) }),
  ])
  expect(records[deck].goneAt).toBeNull()
})

// Story 3: Isolde hands her old phone on; her new phone is added at t=40; Tobin, behind, edits at t=50.
it('owner-gap 3: an answer taken back and given again leaves the new phone\'s edit', () => {
  const vouched = [...PLAYER_IDS, 'T1', 'I1']
  const records = everywhere(list(2, [['A', ada, 0], ['T', tobin, 0], ['I', isolde, at(5)]]), [
    makeDeck('T1', 'T', at(1), deck, isolde), edit('I1', 'I', at(6), deck, { label: 'old phone' }),
    list(3, [['A', ada, 0], ['T', tobin, 0]], vouched), list(4, [['A', ada, 0], ['T', tobin, 0], ['J', isolde, at(40)]], vouched),
    edit('J1', 'J', at(45), deck, { label: 'new phone' }), edit('T2', 'T', at(50), deck, { label: 'Tobin' }),
  ])
  expect(records[deck].label).toBe('new phone')
})

it('a guest becomes a member: an edit by a phone that had not heard is left out, wherever it arrives', () => {
  const records = everywhere(list(1, [['A', ada, 0], ['B', ben, 0]]), [
    makeDeck('B1', 'B', at(10), bdeck, isolde), list(2, [['A', ada, 0], ['B', ben, 0], ['I', isolde, at(20)]], ['B1']), edit('B2', 'B', at(30), bdeck, { label: 'Ben' }),
  ])
  expect(records[bdeck].label).toBe('Tide')
})

it('a guest merged by another phone stays merged, though the phone that made the record edits it', () => {
  const records = everywhere(list(1, [['A', ada, 0], ['C', cleo, 0]]), [
    edit('C1', 'C', at(30), ben, { mergedInto: ada }), edit('A9', 'A', at(31), ben, { name: 'Benedict' }),
  ])
  expect(records[ben]).toMatchObject({ mergedInto: ada, name: 'Benedict' })
})

it('a stolen phone, removed at t=50 with what the admin had: its backdated edit does not count', () => {
  const records = everywhere(list(1, [['A', ada, 0], ['B', ben, 0], ['I', isolde, 0]]), [
    makeDeck('B1', 'B', at(10), bdeck, ben), list(2, [['A', ada, 0], ['I', isolde, 0]], [...PLAYER_IDS, 'B1']), edit('B2', 'B', at(40), bdeck, { label: 'thief' }),
  ])
  expect(records[bdeck]).toMatchObject({ label: 'Tide', player: ben })
})

it('a Fresh start undoes an edit by a phone that stays, and what was kept survives its signer\'s removal', () => {
  const game = 'games/A.g'
  const made = edit('A1', 'A', at(10), game, { result: RESULT, playedAt: at(9), note: 'good' }, true)
  const records = everywhere(first, [made, edit('T1', 'T', at(30), game, { note: 'wrong' }), list(2, [['A', ada, 0], ['T', tobin, 0]], [...PLAYER_IDS, 'A1'], ['T1'])])
  expect(records[game].note).toBe('good')
})

it('H10: nobody makes a record under the id of another phone, before or after', () => {
  const game = 'games/A.g'
  const mine = edit('A1', 'A', at(10), game, { result: RESULT, playedAt: at(9), note: 'real' }, true)
  const forged = edit('T1', 'T', at(5), game, { result: RESULT, playedAt: at(1), note: 'forged' }, true)
  expect(result([mine, forged])[game].note).toBe('real')
  expect(result([forged])[game]).toBeUndefined()
  // The same id made twice by its maker: the first counts (it is the later one that is left out).
  expect(result([mine, edit('A2', 'A', at(20), game, { result: RESULT, playedAt: at(1), note: 'again' }, true)])[game].note).toBe('real')
  expect(makerOf(game)).toBe('A')
})

it('record ids name their maker, and only a record with such an id can be made', () => {
  const id = newRecordId('decks', 'phone-Ab_-1')
  expect(id).toMatch(/^decks\/phone-Ab_-1\.[0-9a-f]{24}$/)
  expect(makerOf(id)).toBe('phone-Ab_-1')
  expect(newRecordId('games', 'x')).not.toBe(newRecordId('games', 'x'))
  expect([makerOf(GROUP_ID), makerOf('decks/nodot'), makerOf('decks/.x'), makerOf('nothing')]).toEqual([null, null, null, null])
  // Made under an id without a maker (as one from before the move has), only `kept` makes it.
  const old = edit('O1', 'A', at(5), 'decks/oldid', { player: ada, commander: 'x' }, true)
  expect(result([old])['decks/oldid']).toBeUndefined()
  expect(replay([old], list(2, [['A', ada, 0]], ['O1']), NOW).records['decks/oldid']).toMatchObject({ commander: 'x' })
})

it('a deck is made for a player who uses the app only by that player', () => {
  const on = list(1, [['A', ada, 0], ['T', tobin, at(0)]])
  expect(result([makeDeck('D1', 'A', at(10), 'decks/A.d', tobin)], NOW, on)['decks/A.d']).toBeUndefined()
  expect(result([makeDeck('D2', 'T', at(10), 'decks/T.d', tobin)], NOW, on)['decks/T.d']).toBeDefined()
  expect(result([makeDeck('D3', 'A', at(10), 'decks/A.g', isolde)], NOW, on)['decks/A.g']).toBeDefined()
})

it('refuses unlisted signers, dropped edits and edits that are not for the record\'s kind, and keeps what is vouched for', () => {
  const made = makeDeck('D1', 'T', at(10), deck, tobin)
  expect(result([made, edit('X1', 'X', at(11), deck, { label: 'unlisted' })])[deck].label).toBe('Tide')
  expect(result([made, edit('T2', 'T', at(11), deck, { label: 'dropped' })], NOW, list(2, [['A', ada, 0], ['T', tobin, 0]], [], ['T2']))[deck].label).toBe('Tide')
  expect(result([made, edit('X1', 'X', at(11), deck, { label: 'vouched' })], NOW, list(2, [['A', ada, 0], ['T', tobin, 0]], ['X1']))[deck].label).toBe('vouched')
  // The edit of a removed phone, vouched for, counts; the same unvouched does not.
  expect(result([made])[deck]).toBeDefined()
  expect(result([made], NOW, list(2, [['A', ada, 0]]))[deck]).toBeUndefined()
  expect(result([made], NOW, list(2, [['A', ada, 0]], ['D1']))[deck]).toBeDefined()
})

it('refuses fields the kind does not have or does not allow, and a record made without a field that has no default', () => {
  const made = makeDeck('D1', 'T', at(10), deck, tobin)
  for (const fields of [{ colour: 'red' }, { bracket: 6 }, { label: 'x'.repeat(41) }, { phones: { x: true } }, {}, { goneAt: -1 }]) {
    expect(result([made, edit('T2', 'T', at(11), deck, fields)])[deck], JSON.stringify(fields)).toMatchObject({ label: 'Tide', bracket: null })
  }
  expect(result([edit('D2', 'T', at(10), 'decks/T.d2', { player: tobin }, true)])['decks/T.d2']).toBeUndefined()
  expect(result([edit('D3', 'T', at(10), 'decks/T.d3', { player: tobin, commander: 'x', phones: {} }, true)])['decks/T.d3']).toBeUndefined()
  expect(result([edit('N1', 'T', at(10), 'cards/T.x', { name: 'x' }, true)])['cards/T.x']).toBeUndefined()
  // An edit of a record that was never made counts nothing, also if the record is made later by another id.
  expect(result([edit('T3', 'T', at(10), 'decks/T.never', { label: 'x' })])['decks/T.never']).toBeUndefined()
})

it('lets only the admin change the group name, and a game only after saving: its winning move, type and note', () => {
  const game = 'games/A.g'
  const made = edit('A1', 'A', at(10), game, { result: RESULT, playedAt: at(9) }, true)
  const group = edit('G0', 'A', at(2), GROUP_ID, { name: 'Table' }, true)
  expect(result([group, edit('G1', 'A', at(3), GROUP_ID, { name: 'Our table' })])[GROUP_ID].name).toBe('Our table')
  expect(result([group, edit('G1', 'T', at(3), GROUP_ID, { name: 'Our table' })])[GROUP_ID].name).toBe('Table')
  expect(result([group, edit('G2', 'T', at(3), GROUP_ID, { name: 'x' }, true)])[GROUP_ID].name).toBe('Table')
  // Nor does a member's making of it, also not backdated before the admin's.
  expect(result([edit('G3', 'T', at(1), GROUP_ID, { name: 'Mine' }, true), group])[GROUP_ID].name).toBe('Table')
  const games = result([made, edit('T1', 'T', at(11), game, { winningMove: 'combo', winningMoveType: 'combo', note: 'ok' }), edit('T2', 'T', at(12), game, { playedAt: 1 }), edit('T3', 'T', at(13), game, { deletedAt: at(13) })])[game]
  expect(games).toMatchObject({ winningMove: 'combo', winningMoveType: 'combo', note: 'ok', playedAt: at(9), deletedAt: null })
})

it('lets only the admin\'s device put a game in the bin, bring it back and delete it for good, and then nothing counts on it', () => {
  const game = 'games/T.g'
  const made = edit('T1', 'T', at(10), game, { result: RESULT, playedAt: at(9) }, true)
  const on = list(1, [['A', ada, 0], ['T', tobin, 0]])
  const at_ = (edits: ReturnType<typeof edit>[]) => result([made, ...edits], NOW, on)[game]
  // The maker can't, nor another member; the admin can.
  expect(at_([edit('T2', 'T', at(11), game, { deletedAt: at(11) })])).toMatchObject({ deletedAt: null, goneAt: null })
  expect(at_([edit('T3', 'T', at(11), game, { goneAt: at(11) })])).toMatchObject({ deletedAt: null, goneAt: null })
  expect(at_([edit('A2', 'A', at(11), game, { deletedAt: at(11) })])).toMatchObject({ deletedAt: at(11) })
  expect(at_([edit('A2', 'A', at(11), game, { deletedAt: at(11) }), edit('A3', 'A', at(12), game, { deletedAt: null })])).toMatchObject({ deletedAt: null })
  // A member's note still counts next to an admin's edit, and an edit that mixes allowed and forbidden fields counts as a whole or not at all.
  expect(at_([edit('T4', 'T', at(11), game, { note: 'ok', deletedAt: at(11) })])).toMatchObject({ note: '', deletedAt: null })
  expect(at_([edit('A4', 'A', at(11), game, { note: 'by admin', deletedAt: at(11) })])).toMatchObject({ note: 'by admin', deletedAt: at(11) })
  const gone = at_([edit('A5', 'A', at(11), game, { goneAt: at(11) }), edit('T5', 'T', at(12), game, { note: 'late' }), edit('A6', 'A', at(13), game, { goneAt: null, deletedAt: null })])
  expect(gone).toMatchObject({ goneAt: at(11), note: '', deletedAt: null })
})

it('lets only the owner delete a deck for good, and then nothing counts', () => {
  const on = list(1, [['A', ada, 0], ['T', tobin, 0], ['I', isolde, 0]])
  const made = makeDeck('D1', 'I', at(10), 'decks/I.d', isolde)
  expect(result([made, edit('T2', 'T', at(11), 'decks/I.d', { goneAt: at(11) })], NOW, on)['decks/I.d'].goneAt).toBeNull()
  const gone = result([made, edit('I2', 'I', at(11), 'decks/I.d', { goneAt: at(11), commander: '' }), edit('I3', 'I', at(12), 'decks/I.d', { label: 'back', goneAt: null })], NOW, on)['decks/I.d']
  expect(gone).toMatchObject({ goneAt: at(11), label: 'Tide' })
})

it('leaves out an edit dated more than an hour ahead of the phone\'s clock (a day for making a record), and counts it once the time has come (F15)', () => {
  const made = makeDeck('D1', 'T', at(10), deck, tobin)
  expect(MAX_AHEAD).toBe(60 * 60 * 1000)
  const ahead = edit('T2', 'T', NOW + MAX_AHEAD, deck, { label: 'exactly a day' })
  const far = edit('T3', 'T', NOW + MAX_AHEAD + 1, deck, { label: 'too far' })
  expect(result([made, ahead])[deck].label).toBe('exactly a day')
  expect(result([made, far])[deck].label).toBe('Tide')
  // The future edit also doesn't beat later honest edits for ever: it is simply not there until its day.
  const honest = edit('T4', 'T', NOW + 5000, deck, { label: 'honest' })
  expect(result([made, far, honest])[deck].label).toBe('honest')
  expect(result([made, far, honest], NOW + 2 * MAX_AHEAD)[deck].label).toBe('too far')
})

it('gives the same on every order and with edits twice, and a list of only the winners (a removal) gives the same records', () => {
  const edits = [
    makeDeck('D1', 'T', at(10), deck, tobin), edit('T2', 'T', at(11), deck, { label: 'two' }), edit('T3', 'T', at(12), deck, { label: 'three', bracket: 3 }),
    edit('T4', 'T', at(12), deck, { label: 'same time, later id' }), edit('A1', 'A', at(13), ben, { mergedInto: ada }),
  ]
  const now = replay([...players, ...edits], first, NOW)
  expect(replay([...edits, ...players, ...edits].reverse(), first, NOW).records).toEqual(now.records)
  expect(now.records[deck]).toMatchObject({ label: 'same time, later id', bracket: 3 })
  expect([...now.winners].sort()).toEqual([...PLAYER_IDS, 'D1', 'T3', 'T4', 'A1'].sort())
  const removed = list(2, [['A', ada, 0]], [...now.winners])
  expect(replay([...players, ...edits], removed, NOW).records).toEqual(now.records)
  expect(replay([...players, ...edits].filter(({ id }) => now.winners.has(id)), removed, NOW).records).toEqual(now.records)
})

it('fills in what a record leaves out, and leaves a player\'s phones to the member list', () => {
  expect(result([])[ada]).toEqual({ id: ada, name: 'ada', createdAt: 0, deletedAt: null, mergedInto: null })
  expect(result([makeDeck('D1', 'T', at(10), deck, tobin)])[deck]).toEqual({
    id: deck, player: tobin, commander: 'Made-up Commander', secondCommander: '', label: 'Tide', bracket: null, mix: null, deckUrl: '', description: '',
    deletedAt: null, goneAt: null, mergedInto: null,
  })
})

it('a member can’t merge their own player into another’s to own their decks, and can’t push a deck into their account', () => {
  const adeck = 'decks/A.tide', tdeck = 'decks/T.mine'
  const records = everywhere(first, [
    makeDeck('A1', 'A', at(10), adeck, ada), makeDeck('T1', 'T', at(11), tdeck, tobin),
    edit('T2', 'T', at(20), tobin, { mergedInto: ada }), edit('T3', 'T', at(21), adeck, { label: 'taken' }), edit('T4', 'T', at(22), adeck, { goneAt: at(22) }),
    edit('T5', 'T', at(23), tdeck, { player: ada }),
  ])
  expect(records[tobin].mergedInto).toBeNull()
  expect(records[adeck]).toMatchObject({ label: 'Tide', goneAt: null, player: ada })
  expect(records[tdeck].player).toBe(tobin)
})

// Norman, 2026-12-20: a record whose owner has no phone on the newest list (a removed friend's decks) may be deleted for good by the admin phone alone.
it('lets the admin delete a removed friend\'s deck for good, and then nothing counts', () => {
  // Isolde's phone was on the list, made her deck, and was removed; she is a guest again.
  const before = list(1, [['A', ada, 0], ['T', tobin, 0], ['I', isolde, 0]])
  const after = list(2, [['A', ada, 0], ['T', tobin, 0]], [...PLAYER_IDS, 'D1'])
  const made = makeDeck('D1', 'I', at(10), 'decks/I.d', isolde)
  expect(replay([...players, made], before, NOW).records['decks/I.d'].goneAt).toBeNull()
  const gone = result([made, edit('A2', 'A', at(20), 'decks/I.d', { goneAt: at(20) }), edit('T3', 'T', at(21), 'decks/I.d', { label: 'back' })], NOW, after)['decks/I.d']
  expect(gone).toMatchObject({ goneAt: at(20), label: 'Tide' })
})

it('does not let a member delete a removed friend\'s deck for good (hiding it is still allowed)', () => {
  const after = list(2, [['A', ada, 0], ['T', tobin, 0]], [...PLAYER_IDS, 'D1'])
  const made = makeDeck('D1', 'I', at(10), 'decks/I.d', isolde)
  const records = result([made, edit('T2', 'T', at(20), 'decks/I.d', { goneAt: at(20) }), edit('T3', 'T', at(21), 'decks/I.d', { deletedAt: at(21) })], NOW, after)
  expect(records['decks/I.d']).toMatchObject({ goneAt: null, deletedAt: at(21) })
})

it('does not let the admin delete a deck for good whose owner has a phone, not even one that was added after the edit', () => {
  const on = list(1, [['A', ada, 0], ['T', tobin, 0], ['I', isolde, 0]])
  const made = makeDeck('D1', 'I', at(10), 'decks/I.d', isolde)
  expect(result([made, edit('A2', 'A', at(20), 'decks/I.d', { goneAt: at(20) })], NOW, on)['decks/I.d'].goneAt).toBeNull()
  // Also not the admin's own player's deck by another phone, and not by a phone that isn't the admin.
  expect(result([makeDeck('D2', 'A', at(10), 'decks/A.d', ada), edit('T2', 'T', at(20), 'decks/A.d', { goneAt: at(20) })], NOW, on)['decks/A.d'].goneAt).toBeNull()
})

it('F15, N4: making a record and changing one may both be dated up to an hour ahead, no more', () => {
  const early = makeDeck('D1', 'T', NOW + MAX_AHEAD_CREATE, deck, tobin)
  expect(result([early])[deck]).toBeDefined()
  expect(result([makeDeck('D2', 'T', NOW + MAX_AHEAD_CREATE + 1, 'decks/T.two', tobin)])['decks/T.two']).toBeUndefined()
  expect(MAX_AHEAD_CREATE).toBe(MAX_AHEAD)
  expect(result([makeDeck('D3', 'T', at(10), 'decks/T.three', tobin), edit('T3', 'T', NOW + 2 * MAX_AHEAD, 'decks/T.three', { label: 'dominating' })])['decks/T.three'].label).toBe('Tide')
})

// Review F4: what others may change of a player's records no longer depends on the date the signer put on the edit.
it('F4: once a player has a device, an edit of their records by someone else counts only if it is kept, whatever its date', () => {
  const on = list(2, [['A', ada, 0], ['T', tobin, 0], ['I', isolde, at(20)]], ['D1'])
  const made = makeDeck('D1', 'T', at(10), deck, isolde)
  // Dated before Isolde's phone was added: it is backdated, so it does not count (it did before).
  const backdated = edit('T2', 'T', at(15), deck, { player: tobin, label: 'Mine' })
  const renamed = edit('T3', 'T', at(16), isolde, { name: 'Renamed' })
  const hers = edit('I1', 'I', at(30), deck, { label: 'Hers' })
  const records = result([made, backdated, renamed, hers], NOW, on)
  expect(records[deck]).toMatchObject({ player: isolde, label: 'Hers' })
  expect(records[isolde].name).toBe('isolde')
  // Still everyone's before that, and kept edits count whoever signed them.
  expect(result([made, backdated], NOW, list(1, [['A', ada, 0], ['T', tobin, 0]]))[deck]).toMatchObject({ player: tobin, label: 'Mine' })
  expect(result([made, backdated], NOW, list(2, [['A', ada, 0], ['T', tobin, 0], ['I', isolde, at(20)]], ['D1', 'T2']))[deck]).toMatchObject({ player: tobin })
})

it('F4: a deck made for a player who has a device, by someone else, counts only if kept; a deck can\'t be moved to such a player either', () => {
  const on = list(2, [['A', ada, 0], ['T', tobin, 0], ['I', isolde, at(20)]])
  expect(result([makeDeck('D1', 'T', at(10), deck, isolde)], NOW, on)[deck]).toBeUndefined()
  const mine = makeDeck('D2', 'T', at(10), 'decks/T.mine', tobin)
  expect(result([mine, edit('T2', 'T', at(11), 'decks/T.mine', { player: isolde })], NOW, on)['decks/T.mine'].player).toBe(tobin)
})

it('F4: a non-kept edit dated before its own signer was added does not count; a kept one does', () => {
  const on = (kept: string[]) => list(2, [['A', ada, 0], ['T', tobin, at(50)]], kept)
  const made = makeDeck('D1', 'A', at(10), 'decks/A.d', caspian)
  const early = edit('T2', 'T', at(40), 'decks/A.d', { label: 'before my phone' })
  const later = edit('T3', 'T', at(60), 'decks/A.d', { label: 'after my phone' })
  expect(result([made, early], NOW, on([]))['decks/A.d'].label).toBe('Tide')
  expect(result([made, later], NOW, on([]))['decks/A.d'].label).toBe('after my phone')
  expect(result([made, early], NOW, on(['T2']))['decks/A.d'].label).toBe('before my phone')
})

it('F4: adding a player\'s first device keeps the winners of their records (and only theirs), so honest history stays', () => {
  const hers = makeDeck('D1', 'T', at(10), deck, isolde)
  const fixed = edit('T2', 'T', at(11), deck, { label: 'Fixed by Tobin' })
  const other = makeDeck('D2', 'T', at(12), 'decks/T.mine', tobin)
  const merged = edit('A1', 'A', at(13), caspian, { mergedInto: isolde })
  const theirs = makeDeck('D3', 'T', at(14), 'decks/T.cas', caspian)
  const before = replay([...players, hers, fixed, other, merged, theirs, edit('T9', 'T', at(15), deck, { label: 'Final' })], first, NOW)
  const kept = winnersOfPlayer(before, isolde).sort()
  // Isolde's player, her deck (made, then the last label), the deck of the guest merged into her, and the merge; not Tobin's own deck, and not the superseded label.
  expect(kept).toEqual(['A1', 'D1', 'D3', 'P0', 'P2', 'T9'].sort())
  const after = list(2, [['A', ada, 0], ['T', tobin, 0], ['I', isolde, at(30)]], kept)
  const records = replay([...players, hers, fixed, other, merged, theirs, edit('T9', 'T', at(15), deck, { label: 'Final' }), edit('T8', 'T', at(16), deck, { label: 'Late' })], after, NOW).records
  expect(records[deck].label).toBe('Final')
  expect(records['decks/T.cas']).toBeDefined()
})

// Norman, 2026-12-24: the wrong deck was picked for a player, and only the admin puts it right.
it('lets only the admin\'s device change a saved game\'s decks, and nothing else of its result', () => {
  const game = 'games/T.g'
  const made = edit('T1', 'T', at(10), game, { result: RESULT, playedAt: at(9) }, true)
  const decks = { ...RESULT, seats: RESULT.seats.map((seat, i) => (i === 1 ? { ...seat, deck: 'decks/b' } : seat)) }
  const after = (signer: string, change: object) => result([made, edit('X1', signer, at(20), game, { result: change })])[game].result
  expect(after('A', decks)).toEqual(decks)
  // Not the maker or another member.
  expect(after('T', decks)).toEqual(RESULT)
  const others = [
    { ...decks, winners: [1] }, { ...decks, firstSeat: 0 }, { ...decks, direction: 'clockwise' }, { ...decks, type: 'duel' },
    { ...decks, seats: decks.seats.map(seat => ({ ...seat, player: 'players/b' })) }, { ...decks, seats: decks.seats.map(seat => ({ ...seat, side: 1 - seat.side })) },
    { ...decks, seats: [...decks.seats, { player: 'players/a', deck: 'decks/a', side: 2 }] },
  ]
  for (const change of others) expect(after('A', change), JSON.stringify(change)).toEqual(RESULT)
})
