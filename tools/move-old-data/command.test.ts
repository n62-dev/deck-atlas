/// <reference types="node" />
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, expect, it } from 'vitest'
import { usesApp } from '../../src/core/permission'
import { chooseMe, joinGroup } from '../../src/db/group'
import { receive } from '../../src/db/receive'
import { aPhone } from '../../src/db/test-phones'
import { unpack } from '../../src/sync/file'
import { readKey } from '../../src/sync/group-key'

/* Runs the command as Norman does, with another home folder. */

const here = fileURLToPath(new URL('.', import.meta.url))
const home = mkdtempSync(join(tmpdir(), 'move-old-data-'))
afterAll(() => rmSync(home, { recursive: true }))

const run = (backup: string, HOME: string) =>
  spawnSync('node', [join(here, 'run.mjs'), backup], { encoding: 'utf8', env: { ...process.env, HOME } })

it('writes a file that an empty phone can open with the key', async () => {
  const { stdout, stderr, status } = run(join(here, 'made-up-backup.json'), home)
  expect({ stderr, status }).toEqual({ stderr: '', status: 0 })
  expect(stdout).toContain('5 players, 8 decks, 7 games\nGames and wins match the old standings.')

  const [file] = readdirSync(home)
  expect(stdout).toContain(join(home, file))
  const key = await readKey(stdout.match(/Group key: (.*)/)![1])

  const phone = aPhone()
  await joinGroup(phone, key!)
  const received = await receive(phone, await unpack(readFileSync(join(home, file), 'utf8'), key!))
  expect(received).toEqual({
    added: { players: 5, decks: 8, games: 7 }, changed: { players: 0, decks: 0, games: 0 }, unreadable: 0,
  })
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
  expect(readdirSync(home)).toEqual(before)
})
