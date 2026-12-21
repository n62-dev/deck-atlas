import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { newPairCode, type PairCode } from './crypto/joining'
import { publicKeysOf } from './crypto/keys'
import { startAdminJoining } from './members-admin'
import { startJoining } from './members-join'
import { aWorld, NOW, type Name } from './members-test-world'
import type { JoinRoom } from './sync/room-port'

/** The joining room is entered again when the app comes back to the front before the other device was found (phone check A4, 2026-12-21). Made-up names only. */

type World = Awaited<ReturnType<typeof aWorld>>
const codeOf = async (w: World, name: Name): Promise<PairCode> => newPairCode(await publicKeysOf(w.phones[name].made.keys), w.phones[name].made.id)
const INTRO = { group: 'made-up-group', groupName: 'Friday table', adminName: 'Ada' }
const quiet = (promise: Promise<unknown>) => Promise.race([promise.then(() => 'came'), new Promise(resolve => setTimeout(() => resolve('waiting'), 50))])

/** The page as the tests see it: a node has no document, so one that tells when it is hidden or shown. */
const page = Object.assign(new EventTarget(), { visibilityState: 'visible' })
const turn = (state: 'hidden' | 'visible') => {
  page.visibilityState = state
  page.dispatchEvent(new Event('visibilitychange'))
}
beforeEach(() => void vi.stubGlobal('document', page))
afterEach(() => void vi.unstubAllGlobals())

/** The first room that is entered misses the other (as a phone that was hidden does): it is in a room of its own. The later ones are the right room. */
const missingFirst = (w: World): JoinRoom => {
  let entered = 0
  return (config, roomId) => w.world.join(entered++ === 0 ? { ...config, password: 'nobody-is-here' } : config, roomId)
}

async function start(w: World, missing: 'admin' | 'new') {
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const { ada, cleo } = w.phones
  const join = (who: 'admin' | 'new') => (missing === who ? missingFirst(w) : w.world.join)
  const adminSide = await startAdminJoining(ada.db, ada.phone, null, { keys: ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join: join('admin') }, () => NOW)
  const side = await startJoining(cleo.phone, { own: newcomer, scanned: admin, join: join('new') }, () => cleo.db)
  await w.settle()
  return { adminSide, side }
}

for (const missing of ['admin', 'new'] as const) {
  it(`coming back to the front before the other device is found enters the room again, and then the two meet and go on (the ${missing} side missed)`, async () => {
    const w = await aWorld([])
    const { adminSide, side } = await start(w, missing)
    expect(await quiet(adminSide.candidate)).toBe('waiting')
    const before = w.world.joined.length
    turn('hidden')
    await w.settle()
    expect(w.world.joined.length).toBe(before)
    turn('visible')
    await w.settle()
    // Both phones were hidden and are shown again, and neither has found the other: both enter again.
    expect(w.world.joined.length).toBe(before + 2)
    await adminSide.candidate
    await side.intro
    await side.confirm()
    await adminSide.went
    expect(w.world.joined.length).toBe(before + 2)
  })
}

it('once the other device is found, coming back to the front does not enter the room again', async () => {
  const w = await aWorld([])
  const { adminSide, side } = await start(w, 'new')
  turn('visible')
  await w.settle()
  await adminSide.candidate
  await side.check
  const entered = w.world.joined.length
  turn('hidden')
  turn('visible')
  await w.settle()
  expect(w.world.joined.length).toBe(entered)
  // The room still works: the rest goes on as before.
  await side.intro
  await side.confirm()
  await adminSide.went
})

it('a room that was closed is not entered again, and a room that was entered again is left when it is closed', async () => {
  const w = await aWorld([])
  const { adminSide, side } = await start(w, 'new')
  turn('visible')
  await w.settle()
  const rooms = w.world.joined.length
  await side.close()
  turn('visible')
  await w.settle()
  expect(w.world.joined.length).toBe(rooms)
  await adminSide.close()
  expect(w.world.joined.every(room => room.isLeft)).toBe(true)
})
