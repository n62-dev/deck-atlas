// What sharing over Wi-Fi sends when two phones connect, and how long it holds up each phone. CI doesn't run it.
//   npm run build && node tools/measure-sharing/run.mjs [number of games …]
// DIST=folder/ measures another build, for example one made from an earlier commit in a git worktree. SECOND=folder/ gives the second phone
// another build than the first, to see that an older and a newer version still share.
// Two simulated phones in Chromium, both with the processor slowed down six times, meet through a fake relay. The first is open already
// (the phone at the table, with a game running) and holds a made-up group (made-up-group.ts); the second opens the app and connects. Either it holds the same
// group, as on a usual evening, or none yet, as a new phone. "Sent" is what each phone put on the connection; "longest pause" is the
// longest time its page couldn't react, from its first message on; "time" runs from the second phone opening until the last message.
import { chromium } from '@playwright/test'
import { readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'

// Longer than a newer phone waits for the list of an older one.
const SLOWER = 6, QUIET = 20_000
const counts = process.argv.slice(2).map(Number)
const load = async path => (await runnerImport(fileURLToPath(new URL(path, import.meta.url)), { configFile: false, logLevel: 'error' })).module
const [{ madeUpGroup }, { FakeRelay }, { newKey }] = await Promise.all(
  ['made-up-group.ts', '../../e2e/fake-relay.ts', '../../src/sync/group-key.ts'].map(load)
)

// The built app, read once, so that a build by someone else during the run doesn't mix two versions.
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' }
async function serve(dist, port) {
  const files = new Map(readdirSync(dist, { recursive: true, encoding: 'utf8' }).filter(file => extname(file)).map(file => [`/${file}`, readFileSync(dist + file)]))
  const server = createServer((request, response) => {
    const path = new URL(request.url, 'http://phone').pathname.replace(/\/$/, '/index.html')
    if (!files.has(path)) return void response.writeHead(404).end()
    response.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(files.get(path))
  })
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve))
  return { address: `http://127.0.0.1:${port}/`, close: () => server.close() }
}
const dist = process.env.DIST ?? fileURLToPath(new URL('../../dist/', import.meta.url))
const servers = [await serve(dist, 4177), await serve(process.env.SECOND ?? dist, 4178)]

/** Counts what the page sends to other phones, and the times it was busy for longer than 50 ms. */
function measure() {
  window.measured = { sent: 0, first: null, pauses: [] }
  const send = RTCDataChannel.prototype.send
  RTCDataChannel.prototype.send = function (data) {
    window.measured.first ??= performance.now()
    window.measured.sent += data.byteLength ?? data.size ?? data.length
    return send.call(this, data)
  }
  new PerformanceObserver(list => window.measured.pauses.push(...list.getEntries().map(task => [task.startTime, task.duration])))
    .observe({ type: 'longtask' })
}

/** Writes the group straight into the app's database, as if it had been shared before, and the running game where the app keeps it. */
async function fill({ key, me, records, game }) {
  if (game) localStorage.setItem('deck-atlas-running-game', JSON.stringify(game))
  const db = await new Promise((resolve, reject) => Object.assign(indexedDB.open('deck-atlas'), { onsuccess: event => resolve(event.target.result), onerror: reject }))
  const writing = db.transaction(['players', 'decks', 'games', 'own'], 'readwrite')
  for (const record of records) writing.objectStore(record.id.split('/')[0]).put(record)
  writing.objectStore('own').put({ id: 'own', key, me, answer: null })
  await new Promise(resolve => (writing.oncomplete = resolve))
  db.close()
}

async function aPhone(browser, address, relay, key, me, records, game = null) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 800 }, serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin: address.slice(0, -1), localStorage: [{ name: 'deck-atlas-preferences', value: '{"oled":false}' }] }] },
  })
  await relay.serve(context)
  await context.addInitScript(measure)
  const page = await context.newPage()
  await page.goto(address)
  await page.evaluate(fill, { key, me, records, game })
  await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: SLOWER })
  return page
}

const result = page => page.evaluate(() => {
  const { sent, first, pauses } = window.measured
  return { sent, pause: Math.max(0, ...pauses.filter(([start]) => first !== null && start >= first).map(([, duration]) => duration)) }
})
const games = page => page.evaluate(() => new Promise(resolve => {
  indexedDB.open('deck-atlas').onsuccess = event => {
    const db = event.target.result
    db.transaction('games').objectStore('games').count().onsuccess = counted => { resolve(counted.target.result); db.close() }
  }
}))

/** A game of four that just started, kept as version 3 of the app did, which every later version reads. */
function aRunningGame(group) {
  const seats = group.filter(record => record.id.startsWith('players/')).slice(0, 4)
    .map(player => ({ player: player.id, deck: group.find(record => record.player === player.id).id }))
  return {
    version: 3, setup: { startingLife: 40, commanders: [1, 1, 1, 1] }, planechase: false, startedAt: Date.now(), ending: null, seats,
    timeline: [{ at: Date.now(), kind: 'first', seat: 0, direction: 'clockwise' }],
  }
}

// Chromium's own WebRTC addresses, as in playwright.config.ts: a hidden one can't be looked up here.
const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] })
console.log('games  second phone   sent by first  sent by second  longest pause first  second   time')
for (const count of counts.length ? counts : [1000, 2000]) {
  const group = madeUpGroup(count)
  const players = group.filter(record => record.id.startsWith('players/'))
  for (const same of [true, false]) {
    const relay = new FakeRelay(), key = await newKey()
    const first = await aPhone(browser, servers[0].address, relay, key, players[0].id, group, aRunningGame(group))
    await first.reload()
    await first.getByRole('toolbar', { name: 'Game controls' }).waitFor()
    const second = await aPhone(browser, servers[1].address, relay, key, same ? players[1].id : null, same ? group : [])
    const start = Date.now()
    await second.reload()

    // Done when nothing more than a few small control messages was sent for a while. A slowed-down phone can take seconds to pass on what it got.
    let sent = -1, lastSent = Date.now()
    while (Date.now() - lastSent < QUIET && Date.now() - start < 300_000) {
      await new Promise(resolve => setTimeout(resolve, 250))
      const now = (await result(first)).sent + (await result(second)).sent
      if (now > sent + 1024 || now === 0) [sent, lastSent] = [now, Date.now()]
    }
    const [a, b, arrived] = [await result(first), await result(second), await games(second)]
    if (arrived !== count) console.log(`  the second phone has ${arrived} of ${count} games`)
    const kb = bytes => `${Math.round(bytes / 1024)} KB`.padStart(14)
    const ms = time => `${(time / 1000).toFixed(2)} s`.padStart(6)
    console.log(`${String(count).padStart(5)}  ${(same ? 'same group' : 'new phone').padEnd(13)} ${kb(a.sent)}  ${kb(b.sent)}  ${ms(a.pause).padStart(19)}  ${ms(b.pause)}  ${ms(lastSent - start)}`)
    await Promise.all([first.context().close(), second.context().close()])
  }
}
await browser.close()
for (const server of servers) server.close()
