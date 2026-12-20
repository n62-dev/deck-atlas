// Runs the trial page (phone/) in Playwright's Chromium with a virtual authenticator, and in Firefox where it starts. CI doesn't run it.
//   npx vite build spikes/members/phone --outDir <folder> --base ./ && node spikes/members/browser.mjs <folder>
import { chromium, firefox } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'

const dist = process.argv[2]
const types = { '.html': 'text/html', '.js': 'text/javascript' }
const server = createServer((request, response) => {
  const path = new URL(request.url, 'http://x').pathname.replace(/\/$/, '/index.html')
  try { response.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }).end(readFileSync(join(dist, path))) } catch { response.writeHead(404).end() }
})
await new Promise(resolve => server.listen(4190, '127.0.0.1', resolve))
// localhost, not 127.0.0.1: a passkey needs a host name.
const address = 'http://localhost:4190/'

async function run(name, browserType, withAuthenticator) {
  let browser
  const executablePath = name === 'firefox' ? process.env.FIREFOX : undefined
  try { browser = await browserType.launch({ executablePath }) } catch (error) { console.log(`${name}: doesn't start here (${String(error.message).split('\n')[0]})`); return }
  let context
  try { context = await browser.newContext() } catch (error) { console.log(`${name}: starts, but doesn't work with this Playwright (${String(error.message).split('\n')[0]})`); await browser.close(); return }
  const page = await context.newPage()
  if (withAuthenticator) {
    const cdp = await context.newCDPSession(page)
    await cdp.send('WebAuthn.enable')
    await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } })
  }
  await page.goto(address)
  const steps = withAuthenticator ? ['keys', 'speed', 'passkey', 'sign'] : ['keys', 'speed']
  for (const step of steps) {
    const before = (await page.textContent('#out')).length
    await page.click(`#${step}`)
    await page.waitForFunction(length => document.querySelector('#out').textContent.length > length && !document.querySelector('#out').textContent.endsWith('yes\n'), before, { timeout: 120_000 }).catch(() => {})
    await page.waitForTimeout(step === 'speed' ? 8000 : 500)
  }
  const first = await page.textContent('#out')
  // Again after a reload: the same keys, from IndexedDB.
  await page.reload()
  await page.click('#keys')
  await page.waitForTimeout(1500)
  console.log(`--- ${name} ${browser.version()}\n${first}--- after a reload\n${await page.textContent('#out')}`)
  await browser.close()
}

await run('chromium', chromium, true)
await run('firefox', firefox, false)
server.close()
