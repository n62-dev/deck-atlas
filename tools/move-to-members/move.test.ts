/// <reference types="node" />
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { pack } from './old-file'
import { newKey } from './old-key'
import { madeUpGroup } from '../measure-sharing/made-up-group'
import { Problem, moveToMembers, type Output } from './move'
import { STARTING_FORMAT, readStartingFile } from '../../src/core/starting-file'
import { SUITE_1 } from '../../src/crypto/suite'

// Made-up data only: a made-up group packed with a made-up key, the way the app does.
let folder: string, input: string, output: string
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'move-to-members-'))
  ;[input, output] = [join(folder, 'old.txt'), join(folder, 'new.json')]
})
afterEach(() => rm(folder, { recursive: true, force: true }))

const group = [...madeUpGroup(5), { id: 'group/this', name: 'Made-up Group Name', edits: { name: { time: 7, byOwner: true } } }]
// Marks that the script drops: an owner's edit, and a deck that got a new owner.
group[10].edits.player = { time: 5, byOwner: true, since: 4 }

/** Runs the script on a file made with `key`, typing `typed`. */
async function run(records: unknown[], key: string, typed = key) {
  await writeFile(input, await pack(records, key))
  const lines: string[] = []
  const result = await moveToMembers(input, output, async () => typed, line => lines.push(line)).then(() => null, (error: unknown) => error)
  return { lines, error: result }
}
const written = async () => JSON.parse(await readFile(output, 'utf8')) as Output

it('writes the starting file the app reads: every record with its fields and newest edit time, without byOwner, since, phones', async () => {
  const key = await newKey()
  const { lines, error } = await run(group, key)
  expect(error).toBeNull()

  const result = await written()
  expect(result.format).toBe(STARTING_FORMAT)
  expect(result.suite).toBe(SUITE_1.id)
  const read = readStartingFile(result, Date.now())
  expect(read).not.toBeNull()
  expect(read!.records).toHaveLength(76)
  expect(read!.records.filter(record => record.id.startsWith('decks/'))).toHaveLength(60)
  expect(read!.records.find(record => record.id === 'group/this')).toEqual({ id: 'group/this', time: 7, fields: { name: 'Made-up Group Name' } })

  for (const old of group) {
    const record = read!.records.find(record => record.id === old.id)!
    const times = Object.entries(old.edits).filter(([name]) => name !== 'phones').map(([, edit]) => edit.time)
    expect(record.time).toBe(Math.max(0, ...times))
    for (const [name, value] of Object.entries(old)) if (!['id', 'edits', 'phones'].includes(name)) expect(record.fields[name]).toEqual(value)
  }
  expect(JSON.stringify(result)).not.toMatch(/byOwner|since|phones/)

  expect(lines).toContain('Records read: 76')
  expect(lines.join('\n')).toContain('Kept: 10 players, 60 decks, 5 games, the group record (76 in all)')
  expect(lines.join('\n')).toContain('Unreadable and left out: 0')
  expect(lines.join('\n')).toContain('the phones of 5 players')
  expect((await stat(output)).mode & 0o777).toBe(0o600)
})

it('says so plainly, and writes nothing, when the key is wrong, is not a key, or the file is of another group', async () => {
  const [key, other] = [await newKey(), await newKey()]
  const wrong = await run(group, key, other)
  expect(wrong.error).toBeInstanceOf(Problem)
  expect((wrong.error as Problem).message).toMatch(/do not fit/)

  const typo = await run(group, key, key.replace(/.$/, last => (last === '0' ? '1' : '0')))
  expect((typo.error as Problem).message).toMatch(/not a group key/)
  expect((await run(group, key, 'hello')).error).toBeInstanceOf(Problem)

  await expect(stat(output)).rejects.toThrow()
})

it('says so when the file is damaged or not ours', async () => {
  const key = await newKey()
  const file = await pack(group, key)
  for (const text of [file.slice(0, -30), file.replace(/"data":"./, '"data":"!'), 'hello', '{"app":"deck-atlas"']) {
    await writeFile(input, text)
    const error = await moveToMembers(input, output, async () => key, () => {}).then(() => null, (e: unknown) => e)
    expect(error).toBeInstanceOf(Problem)
  }
  const missing = await moveToMembers(join(folder, 'nothing.txt'), output, async () => key, () => {}).then(() => null, (e: unknown) => e)
  expect(missing).toBeInstanceOf(Problem)
  await expect(stat(output)).rejects.toThrow()
})

it('never overwrites an output file, and doesn’t even ask for the key', async () => {
  await writeFile(output, 'something')
  let asked = false
  const error = await moveToMembers(input, output, async () => ((asked = true), ''), () => {}).then(() => null, (e: unknown) => e)
  expect(error).toBeInstanceOf(Problem)
  expect(asked).toBe(false)
  expect(await readFile(output, 'utf8')).toBe('something')
})

it('counts an unreadable record, by reason, and goes on with the rest', async () => {
  const key = await newKey()
  const bad = { ...madeUpGroup(1).at(-1)!, id: 'games/broken', result: 'Secret Note' }
  const { lines, error } = await run([...group, bad, 'Secret Note', { id: 'moons/1', edits: {} }, { id: 'players/x', name: 'Secret Note' }], key)
  expect(error).toBeNull()
  const text = lines.join('\n')
  expect(text).toContain('Records read: 80')
  expect(text).toContain('Kept: 10 players, 60 decks, 5 games, the group record (76 in all)')
  expect(text).toContain('Unreadable and left out: 4')
  expect(text).toMatch(/1 × not a record/)
  expect(text).toMatch(/1 × a kind of record this version doesn’t know/)
  expect(text).toMatch(/1 × no edit times/)
  expect(text).toMatch(/1 × a field value that isn’t allowed/)
  expect((await written()).records.filter(record => record.id.startsWith('games/'))).toHaveLength(5)
})

it('prints no name, note or key, nor anything worked out from them', async () => {
  const key = await newKey()
  const named = group.map(record => ('name' in record && record.id.startsWith('players/') ? { ...record, name: 'Zebulon Quux' } : record))
  const bad = { id: 'games/secret-id-Zebulon', edits: {}, note: 'Zebulon Quux' }
  const { lines } = await run([...named, bad, 'Zebulon Quux'], key)
  const result = await written()
  const all = lines.join('\n')
  expect(JSON.stringify(result)).toContain('Zebulon Quux')
  for (const secret of ['Zebulon', 'Quux', 'Made-up', 'Player ', key, key.replaceAll(' ', ''), 'secret-id']) expect(all).not.toContain(secret)

  // The messages of a failure too.
  const other = await newKey()
  const failed = await run(named, key, other)
  expect((failed.error as Problem).message).not.toContain(key)
  expect((failed.error as Problem).message).not.toContain(other)
})

it('sets an edit dated in the future to now, so the app doesn’t turn the whole file down', async () => {
  const key = await newKey()
  const ahead = Date.now() + 7 * 24 * 3600_000
  const { lines, error } = await run([...group.slice(0, -1), { id: 'group/this', name: 'Made-up Group Name', edits: { name: { time: ahead, byOwner: true } } }], key)
  expect(error).toBeNull()
  expect(lines.join('\n')).toContain('Dated in the future, set to now: 1')
  const read = readStartingFile(await written(), Date.now())
  expect(read).not.toBeNull()
  expect(read!.records.find(record => record.id === 'group/this')!.time).toBeLessThanOrEqual(Date.now())
})
