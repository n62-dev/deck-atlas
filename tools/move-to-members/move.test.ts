/// <reference types="node" />
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { pack } from '../../src/sync/file'
import { newKey } from '../../src/sync/group-key'
import { madeUpGroup } from '../measure-sharing/made-up-group'
import { Problem, moveToMembers, type Output } from './move'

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

it('keeps the records and their edit times, and drops byOwner, since, phones', async () => {
  const key = await newKey()
  const { lines, error } = await run(group, key)
  expect(error).toBeNull()

  const result = await written()
  expect(result.format).toBe('move-to-members/1')
  expect(result.from).toMatch(/^[0-9a-f]{16}$/)
  expect(result.madeAt).toBeGreaterThan(Date.now() - 60_000)
  expect(result.players).toHaveLength(10)
  expect(result.decks).toHaveLength(60)
  expect(result.games).toHaveLength(5)
  expect(result.group).toEqual({ id: 'group/this', name: 'Made-up Group Name', edits: { name: 7 } })

  const expected = group.map(({ edits, ...record }): { id: string; edits: unknown } => ({
    ...Object.fromEntries(Object.entries(record).filter(([name]) => name !== 'phones')),
    id: record.id,
    edits: Object.fromEntries(Object.entries(edits).filter(([name]) => name !== 'phones').map(([name, edit]) => [name, edit.time])),
  }))
  const kept = [...result.players, ...result.decks, ...result.games, result.group]
  expect(kept.sort((a, b) => a!.id.localeCompare(b!.id))).toEqual(expected.sort((a, b) => a.id.localeCompare(b.id)))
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
  expect((await written()).games).toHaveLength(5)
})

it('prints no name, note or key, nor anything worked out from them', async () => {
  const key = await newKey()
  const named = group.map(record => ('name' in record && record.id.startsWith('players/') ? { ...record, name: 'Zebulon Quux' } : record))
  const bad = { id: 'games/secret-id-Zebulon', edits: {}, note: 'Zebulon Quux' }
  const { lines } = await run([...named, bad, 'Zebulon Quux'], key)
  const result = await written()
  const all = lines.join('\n')
  expect(JSON.stringify(result)).toContain('Zebulon Quux')
  for (const secret of ['Zebulon', 'Quux', 'Made-up', 'Player ', result.from, key, key.replaceAll(' ', ''), 'secret-id']) expect(all).not.toContain(secret)

  // The messages of a failure too.
  const other = await newKey()
  const failed = await run(named, key, other)
  expect((failed.error as Problem).message).not.toContain(key)
  expect((failed.error as Problem).message).not.toContain(other)
})
