import { expect, it } from 'vitest'
import { newGroupSecret } from '../crypto/secret'
import { FileProblem, MiB } from './limits'
import { makeMembersFile, MEMBERS_FORMAT, openMembersBody, readMembersHeader } from './members-file'

const secret = newGroupSecret(3)
const make = (edits: unknown[] = []) => makeMembersFile({ suite: 1, group: 'made-up-group', secret, gift: null, lists: [], edits: edits as never[] })

it('writes the group and the secret’s number in the header, in plain, and nothing of the records', async () => {
  const text = await make([{ fields: { name: 'Made-up Name' } }])
  expect(JSON.parse(text)).toMatchObject({ app: 'deck-atlas', format: MEMBERS_FORMAT, group: 'made-up-group', number: 3 })
  expect(text).not.toContain('Made-up Name')
  const header = readMembersHeader(text)
  expect(header).toMatchObject({ group: 'made-up-group', number: 3, gift: null })
  expect(await openMembersBody(header, secret)).toEqual({ lists: [], edits: [{ fields: { name: 'Made-up Name' } }] })
})

it('refuses another secret, a changed body and a body that unpacks to more than the limit, all as one problem a person can read', async () => {
  const header = readMembersHeader(await make())
  await expect(openMembersBody(header, newGroupSecret(3))).rejects.toThrow(FileProblem)
  await expect(openMembersBody(header, { ...secret, number: 4 })).rejects.toThrow(FileProblem)
  await expect(openMembersBody({ ...header, body: `${header.body.slice(0, -3)}AAA` }, secret)).rejects.toThrow('damaged')
  const big = readMembersHeader(await make(Array(2000).fill({ fields: { note: 'x'.repeat(1000) } })))
  await expect(openMembersBody(big, secret, { packed: 10 * MiB, unpacked: 1000 })).rejects.toThrow(FileProblem)
})

it('refuses a header that is not one of ours, or too large', async () => {
  const text = await make()
  expect(() => readMembersHeader(text, { packed: 10, unpacked: 10 })).toThrow('too large')
  for (const bad of ['', 'x', '[]', '{"app":"other"}', JSON.stringify({ ...JSON.parse(text), number: 0 }), JSON.stringify({ ...JSON.parse(text), body: 3 }), JSON.stringify({ ...JSON.parse(text), format: 2 }), JSON.stringify({ ...JSON.parse(text), format: 'members/9' })]) {
    expect(() => readMembersHeader(bad)).toThrow(FileProblem)
  }
})
