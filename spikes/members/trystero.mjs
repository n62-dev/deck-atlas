// Trystero 0.27.0 with an identity of our own, in Playwright's Chromium, through the repo's fake relay (no internet, no real room).
//   npx vite build spikes/members/trystero --outDir <folder> --base ./ && node spikes/members/trystero.mjs <folder>
// Ada and Ben are on the list; Xena (a removed phone that still has the room's password) is not. Each run lasts a minute.
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'

const dist = process.argv[2]
const { FakeRelay } = (await runnerImport(fileURLToPath(new URL('../../e2e/fake-relay.ts', import.meta.url)), { configFile: false, logLevel: 'error' })).module
const server = createServer((request, response) => {
  const path = new URL(request.url, 'http://x').pathname.replace(/\/$/, '/index.html')
  try { response.writeHead(200, { 'content-type': extname(path) === '.js' ? 'text/javascript' : 'text/html' }).end(readFileSync(join(dist, path))) } catch { response.writeHead(404).end() }
})
await new Promise(resolve => server.listen(4191, '127.0.0.1', resolve))
const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] })

async function run(mode, rooms, seconds = 60) {
  const relay = new FakeRelay()
  const phones = {}
  for (const name of ['ada', 'ben', 'xena']) {
    const context = await browser.newContext()
    await relay.serve(context)
    const page = await context.newPage()
    await page.goto('http://127.0.0.1:4191/')
    phones[name] = { page, id: await page.evaluate(() => window.me) }
  }
  const allowed = [phones.ada.id, phones.ben.id]
  for (const [name, { page }] of Object.entries(phones)) {
    // Xena thinks she is still in: her list has everyone.
    await page.evaluate(options => window.start(options), { allowed: name === 'xena' ? [...allowed, phones.xena.id] : allowed, mode, rooms })
  }
  await new Promise(resolve => setTimeout(resolve, seconds * 1000))
  console.log(`--- ${mode}, rooms ${rooms.join(' + ')}, ${seconds} s; ids ada ${phones.ada.id.slice(0, 6)} ben ${phones.ben.id.slice(0, 6)} xena ${phones.xena.id.slice(0, 6)}`)
  for (const [name, { page }] of Object.entries(phones)) {
    console.log(name, JSON.stringify(await page.evaluate(() => window.report())))
    await page.context().close()
  }
}

await run('refuse', ['room-one'])
await run('ignore', ['room-one'])
await run('refuse', ['room-one', 'room-two'], 30)
await browser.close()
server.close()
