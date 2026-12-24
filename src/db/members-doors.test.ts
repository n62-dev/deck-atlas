import { Dexie } from 'dexie'
import { expect, it } from 'vitest'
import { bodyOf } from '../crypto/list'
import { makeUpPhone } from '../crypto/made-up-list'
import { DOOR_MS, awayDevices, currentDoor, doorIsOpen, keepsDoor, markSeen, openDoorRecord } from './members-doors'
import { MembersDatabase } from './members-database'
import { aMembersGroup, NOW } from './members-test-group'

/** Ada (admin), Ben and Cleo are on the list; the door is Ada's. */
async function listed() {
  const s = await aMembersGroup()
  const list = (await s.addCleo())!
  return { ...s, list, ada: s.g.ada.id, ben: s.g.ben.id, cleo: s.g.cleo.id }
}

it('opens a database of version 2 as it was and adds the table of doors, empty', async () => {
  const name = crypto.randomUUID()
  const old = new Dexie(name)
  old.version(1).stores({ edits: 'id, record, signer, time', list: 'id', records: 'id, kind', snapshots: 'at' })
  old.version(2).stores({ chain: 'hash', secrets: 'number' })
  await old.table('secrets').put({ number: 1, secret: 'abc' })
  await old.table('snapshots').put({ at: 5, ids: ['x'] })
  old.close()

  const db = new MembersDatabase(name)
  expect(await db.secrets.get(1)).toEqual({ number: 1, secret: 'abc' })
  expect(await db.snapshots.get(5)).toEqual({ at: 5, ids: ['x'] })
  expect(await db.doors.count()).toBe(0)
  expect(await currentDoor(db)).toBeNull()
  await openDoorRecord(db, 1, NOW)
  expect(await currentDoor(db)).toEqual({ number: 1, openedAt: NOW, seen: [] })
})

it('keeps one door: the newest replaces the one before, with nothing seen yet', async () => {
  const { db, ben } = await listed()
  await openDoorRecord(db, 1, NOW)
  await markSeen(db, [ben], 2)
  await openDoorRecord(db, 2, NOW + 5)
  expect(await db.doors.toArray()).toEqual([{ number: 2, openedAt: NOW + 5, seen: [] }])
})

it('counts a phone as seen only in a room newer than the door’s, once, and ignores it without a door', async () => {
  const { db, ben, cleo } = await listed()
  await markSeen(db, [ben], 2)
  expect(await currentDoor(db)).toBeNull()
  await openDoorRecord(db, 1, NOW)
  await markSeen(db, [ben], 1)
  expect((await currentDoor(db))!.seen).toEqual([])
  await markSeen(db, [ben, cleo], 2)
  await markSeen(db, [ben], 2)
  expect((await currentDoor(db))!.seen).toEqual([ben, cleo])
})

it('without a removed phone on the list, stays open until the 30 days are up or every other phone has been seen, and not for a phone that is off the list', async () => {
  const { db, list, ada, ben, cleo } = await listed()
  const door = { number: 1, openedAt: NOW, seen: [ben] }
  expect(doorIsOpen(door, list, ada, NOW + DOOR_MS - 1)).toBe(true)
  expect(doorIsOpen(door, list, ada, NOW + DOOR_MS)).toBe(false)
  expect(doorIsOpen({ ...door, seen: [ben, cleo] }, list, ada, NOW)).toBe(false)
  // With one, all seen or not: it may still come and is told.
  const removed = [{ id: 'gone', name: 'Gone', at: NOW, keys: list.phones[0].keys }]
  expect(doorIsOpen({ ...door, seen: [ben, cleo] }, { ...list, removed }, ada, NOW + DOOR_MS - 1)).toBe(true)
  expect(doorIsOpen({ ...door, seen: [ben, cleo] }, { ...list, removed }, ada, NOW + DOOR_MS)).toBe(false)
  expect(doorIsOpen({ ...door, seen: [ben, cleo] }, { ...list, removed }, ben, NOW)).toBe(false)
  expect(doorIsOpen(door, list, 'someone-else', NOW)).toBe(false)
  expect(await awayDevices(db, ada, NOW)).toEqual([])
})

it('keeps the door only on the admin’s phone and on a server, never on a member’s device, with the same 30 days and all-seen closing', async () => {
  const { list, ada, ben, cleo } = await listed()
  const pi = await makeUpPhone('Norman', NOW, 1, { kind: 'server', label: 'Pi' })
  const withServer = { ...list, phones: [...list.phones, pi.entry] }
  const door = { number: 1, openedAt: NOW, seen: [] as string[] }
  expect(keepsDoor(withServer, ada)).toBe(true)
  expect(keepsDoor(withServer, pi.id)).toBe(true)
  for (const member of [ben, cleo]) {
    expect(keepsDoor(withServer, member)).toBe(false)
    expect(doorIsOpen(door, withServer, member, NOW)).toBe(false)
  }
  expect(keepsDoor(withServer, 'someone-else')).toBe(false)
  // The same rules as the admin's: open until the 30 days are up or everyone else has been seen.
  expect(doorIsOpen(door, withServer, pi.id, NOW + DOOR_MS - 1)).toBe(true)
  expect(doorIsOpen(door, withServer, pi.id, NOW + DOOR_MS)).toBe(false)
  expect(doorIsOpen({ ...door, seen: [ada, ben, cleo] }, withServer, pi.id, NOW)).toBe(false)
  // A server that has been taken off the list holds no door.
  expect(doorIsOpen(door, list, pi.id, NOW)).toBe(false)
})

it('still names the away phones on a member’s device (the record is kept everywhere), without it holding a door', async () => {
  const { db, ben } = await listed()
  await openDoorRecord(db, 1, NOW)
  expect((await awayDevices(db, ben, NOW + DOOR_MS)).map(({ phone }) => phone.id).length).toBe(2)
  expect(await awayDevices(db, ben, NOW + 1000)).toEqual([])
})

it('names the phones that were not seen once the door has closed, with the day it opened, and only those', async () => {
  const { db, list, ada, ben, cleo } = await listed()
  await openDoorRecord(db, 1, NOW)
  await markSeen(db, [ben], 2)
  expect(await awayDevices(db, ada, NOW + 1000)).toEqual([])
  const away = await awayDevices(db, ada, NOW + DOOR_MS)
  expect(away.map(({ phone, since }) => [phone.id, since])).toEqual([[cleo, NOW]])
  expect(away[0].phone).toEqual(bodyOf(list).phones.find(phone => phone.id === cleo))
  // Seen late, after the door closed: not away any more.
  await markSeen(db, [cleo], 2)
  expect(await awayDevices(db, ada, NOW + DOOR_MS)).toEqual([])
})
