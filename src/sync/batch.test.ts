import { expect, it } from 'vitest'
import { batcher } from './batch'

it('takes what arrives close together in one go, per sender, and everything before `idle` returns', async () => {
  const taken: [string, number[]][] = []
  const batch = batcher<number>(async (sender, items) => void taken.push([sender, items]), 20)
  for (let at = 0; at < 10; at++) batch.add(at % 2 ? 'ben' : 'cleo', [at])
  expect(taken).toEqual([])
  await batch.idle()
  expect(taken).toEqual([['cleo', [0, 2, 4, 6, 8]], ['ben', [1, 3, 5, 7, 9]]])
  await batch.idle()
  expect(taken).toHaveLength(2)
})

it('takes a batch by itself after the wait, and early when it holds a lot', async () => {
  const taken: number[] = []
  const batch = batcher<number>(async (_, items) => void taken.push(items.length), 10, 5)
  batch.add('ben', [1, 2])
  await new Promise(resolve => setTimeout(resolve, 40))
  expect(taken).toEqual([2])
  batch.add('ben', [1, 2, 3, 4, 5])
  await batch.idle()
  expect(taken).toEqual([2, 5])
})

it('goes on when one batch fails, and one after another, never two at once', async () => {
  let running = 0
  let most = 0
  const batch = batcher<number>(async sender => {
    most = Math.max(most, ++running)
    await new Promise(resolve => setTimeout(resolve, 5))
    running--
    if (sender === 'bad') throw new Error('storage failed')
  }, 1)
  batch.add('bad', [1])
  batch.add('ben', [1])
  await batch.idle()
  batch.add('cleo', [1])
  await batch.idle()
  expect(most).toBe(1)
})
