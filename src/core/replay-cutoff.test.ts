import { expect, it } from 'vitest'
import { edit, list } from './replay-phones'
import { replay } from './replay'

// Norman, 2026-12-20: a restore sets a cutoff. An edit of a listed phone dated before it that isn't in `kept` doesn't count.
const DAY = 1_800_000_000_000
const at = (seconds: number) => DAY + seconds * 1000
const NOW = at(1000)
const [ada, ben] = ['players/A.ada', 'players/A.ben']
const players = [edit('PA', 'A', at(1), ada, { name: 'Ada' }, true), edit('PB', 'A', at(1), ben, { name: 'Ben' }, true)]
const deck = 'decks/T.deck'
const made = edit('D1', 'T', at(10), deck, { player: ben, commander: 'Made-up Commander', label: 'Tide' }, true)
const phones: [string, string, number][] = [['A', ada, 0], ['T', ben, 0]]
/** The list as a restore leaves it: what existed was vouched for (`kept`), and what is made later has to come after the cutoff. */
const restored = (cutoff: number, kept: string[] = []) => ({ ...list(2, phones, ['PA', 'PB', 'D1', ...kept]), cutoff })
const labelAfter = (edits: ReturnType<typeof edit>[], on: ReturnType<typeof list> & { cutoff?: number }) => replay([...players, made, ...edits], on, NOW).records[deck]?.label

it('leaves out a late edit of a listed phone that was made before the cutoff and is not kept', () => {
  const late = edit('L1', 'T', at(30), deck, { label: 'Late' })
  expect(labelAfter([late], list(2, phones))).toBe('Late')
  expect(labelAfter([late], restored(at(40)))).toBe('Tide')
})

it('counts an edit made at or after the cutoff', () => {
  const after = edit('L2', 'T', at(40), deck, { label: 'After' })
  expect(labelAfter([after], restored(at(40)))).toBe('After')
  expect(labelAfter([edit('L3', 'T', at(41), deck, { label: 'Later' })], restored(at(40)))).toBe('Later')
})

it('counts an edit before the cutoff that the admin kept, with or without a listed signer', () => {
  const before = edit('L4', 'T', at(30), deck, { label: 'Kept' })
  expect(labelAfter([before], restored(at(40), ['L4']))).toBe('Kept')
  // `made` is before the cutoff too: it only counts because it is kept.
  expect(replay([...players, made], { ...list(2, phones), cutoff: at(40) }, NOW).records[deck]).toBeUndefined()
  expect(replay([...players, made], { ...list(2, phones, ['PA', 'PB', 'D1']), cutoff: at(40) }, NOW).records[deck]).toBeDefined()
})

it('behaves as before without a cutoff, and with a cutoff of 0', () => {
  const late = edit('L1', 'T', at(30), deck, { label: 'Late' })
  const plain = replay([...players, made, late], list(2, phones), NOW)
  expect(replay([...players, made, late], { ...list(2, phones), cutoff: 0 }, NOW)).toEqual(plain)
})
