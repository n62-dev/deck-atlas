/// <reference types="node" />
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, expect, it, vi } from 'vitest'
import { usesApp } from '../../src/core/permission'
import { chooseMe, joinGroup, readGroupName } from '../../src/db/group'
import { receive } from '../../src/db/receive'
import { aPhone } from '../../src/db/test-phones'
import { unpack } from '../../src/sync/file'
import { readKey } from '../../src/sync/group-key'

/* Runs the command as Norman does, with another home folder. */

// Each test starts node a few times: on a busy machine (other e2e runs) that passes vitest's 5 s.
vi.setConfig({ testTimeout: 30_000 })

const here = fileURLToPath(new URL('.', import.meta.url))
const home = mkdtempSync(join(tmpdir(), 'move-old-data-'))
afterAll(() => rmSync(home, { recursive: true }))

const run = (backup: string, HOME: string, ...name: string[]) =>
  spawnSync('node', [join(here, 'run.mjs'), backup, ...(name.length ? name : ['Friday table'])], { encoding: 'utf8', env: { ...process.env, HOME } })

it('writes a file that an empty phone can open with the key', async () => {
  const { stdout, stderr, status } = run(join(here, 'made-up-backup.json'), home)
  expect({ stderr, status }).toEqual({ stderr: '', status: 0 })
  expect(stdout).toContain('Friday table: 5 players, 8 decks, 7 games\nGames and wins match the old standings.')

  const [file] = readdirSync(home)
  expect(stdout).toContain(join(home, file))
  expect(stdout).toContain('Next, on your phone: join with this key in Settings, then tap “Open a file” there')
  const key = await readKey(stdout.match(/Group key: (.*)/)![1])

  const phone = aPhone()
  await joinGroup(phone, key!)
  const received = await receive(phone, await unpack(readFileSync(join(home, file), 'utf8'), key!))
  expect(received).toEqual({
    added: { players: 5, decks: 8, games: 7, group: 1 }, changed: { players: 0, decks: 0, games: 0, group: 0 }, unreadable: 0,
  })
  expect(await readGroupName(phone)).toBe('Friday table')
  const ada = (await phone.players.toArray()).find(player => player.name === 'Ada')!
  await chooseMe(phone, ada.id)
  expect(usesApp(ada.id, await phone.players.toArray())).toBe(true)
})

it('writes nothing inside this repo', () => {
  const before = readdirSync(here)
  const { stderr, status } = run(join(here, 'made-up-backup.json'), here)
  expect(stderr).toContain('is inside this repo')
  expect(status).toBe(1)
  expect(readdirSync(here)).toEqual(before)
})

it('says what is wrong instead of writing a file', () => {
  const before = readdirSync(home)
  expect(run(join(home, 'nothing.json'), home)).toMatchObject({ status: 1, stderr: expect.stringMatching(/^Stopped, no file was written.\nCan't read/) })
  const backup = join(here, 'made-up-backup.json')
  expect(run(backup, home, '')).toMatchObject({ status: 1, stderr: expect.stringContaining('Add the path of the backup and the group’s name') })
  expect(run(backup, home, 'x'.repeat(41))).toMatchObject({ status: 1, stderr: expect.stringContaining("The group’s name: the app doesn't allow") })
  expect(readdirSync(home)).toEqual(before)
})

it('writes no file when games and wins differ from the old standings', () => {
  // Brik's own deck marked as borrowed: the old page leaves it out of the deck's record, the app would count it.
  const backup = JSON.parse(readFileSync(join(here, 'made-up-backup.json'), 'utf8'))
  backup.games[0].seats[1].borrowed = true
  const elsewhere = mkdtempSync(join(tmpdir(), 'move-old-data-'))
  writeFileSync(join(elsewhere, 'backup.json'), JSON.stringify(backup))
  try {
    const { stderr, status } = run(join(elsewhere, 'backup.json'), elsewhere)
    expect(status).toBe(1)
    expect(stderr).toMatch(/^Stopped, no file was written.\nGames and wins don't match the old standings:\nbrik--tide: /)
    expect(readdirSync(elsewhere)).toEqual(['backup.json'])
  } finally {
    rmSync(elsewhere, { recursive: true })
  }
})
