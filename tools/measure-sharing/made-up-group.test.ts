import { expect, it } from 'vitest'
import { readStored } from '../../src/core/merge'
import { gzip } from '../../src/sync/bytes'
import { FILE, pack, unpack } from '../move-to-members/old-file'
import { madeUpGroup } from './made-up-group'

it('makes records that every phone takes in, the same every time', () => {
  const group = madeUpGroup(200)
  expect(group).toHaveLength(10 + 60 + 200)
  for (const record of group) expect(readStored(JSON.parse(JSON.stringify(record)))).toEqual(record)
  expect(madeUpGroup(200)).toEqual(group)
})

it('makes a file of 10 years of games that opens, so far below the file’s limits that 50 years are too', async () => {
  // 50 years take too long for every test run; the size grows with the games.
  const group = madeUpGroup(10 * 150)
  const file = await pack(group, 'key')
  expect(JSON.stringify(group).length).toBeLessThan(FILE.unpacked / 4 / 5)
  expect(file.length).toBeLessThan(FILE.packed / 10 / 5)
  expect(await unpack(file, 'key')).toHaveLength(group.length)
})

it('600 games are about 1 MB compressed (docs/scaling-review.md)', async () => {
  const { byteLength } = await gzip(JSON.stringify(madeUpGroup(600)))
  expect(byteLength).toBeGreaterThan(0.5e6)
  expect(byteLength).toBeLessThan(1.5e6)
})
