// Opens members.html from a static server rooted at mockups/ at phone size, walks every screen, step and side, and checks the main flows.
// Fails on console errors or sideways overflow. node mockups/members-check.mjs [folder for pictures]
import { chromium } from '@playwright/test'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'

const folder = process.argv[2]
const root = new URL('.', import.meta.url)
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://x').pathname
    res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }).end(await readFile(new URL(`.${path}`, root)))
  } catch { res.writeHead(404).end() }
}).listen(0)
const port = server.address().port

const browser = await chromium.launch()
const errors = []
const page = await (await browser.newContext({ viewport: { width: 393, height: 727 }, hasTouch: true, colorScheme: 'dark' })).newPage()
page.on('pageerror', error => errors.push(error.message))
page.on('console', message => message.type() === 'error' && errors.push(message.text()))
page.on('requestfailed', request => errors.push(`failed: ${request.url()}`))
page.on('response', response => response.status() >= 400 && errors.push(`${response.status()}: ${response.url()}`))
await page.goto(`http://localhost:${port}/members.html`)

const wide = () => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
const text = () => page.evaluate(() => document.getElementById('view').innerText)
const shot = name => folder && page.screenshot({ path: `${folder}/members-${name}.png`, fullPage: true })

// Every screen, step and side.
const list = await page.evaluate(() => window.MEMBERS.SCREENS.map(c => ({ id: c.id, steps: c.steps.length, sides: (c.sides ?? [['admin']]).map(s => s[0]) })))
for (const c of list) for (let n = 0; n < c.steps; n++) for (const side of c.sides) {
  await page.evaluate(([id, n, side]) => { window.MEMBERS.go(`${id}:${n}`, side) }, [c.id, n, side])
  const name = `${c.id}-${n + 1}-${side}`
  if (await wide()) errors.push(`${name}: sticks out sideways`)
  const t = await text()
  if (/\?\s*$/m.test(t.split('\n').filter(l => l.length < 40).join('\n'))) errors.push(`${name}: a title or label ends in a question mark`)
  if (/\bphone\b/i.test(t.replace(/· phone/g, ''))) errors.push(`${name}: says phone`)
  await shot(name)
}
console.log(`ok   ${list.reduce((a, c) => a + c.steps * c.sides.length, 0)} views`)

// Starting a group: the whole recovery code has to be pasted back before Next works.
await page.evaluate(() => window.MEMBERS.go('start:2'))
if (!(await page.locator('#rcnext').isDisabled())) errors.push('recovery: Next is on before the code was entered')
await page.tap('[data-act=wrongRc]')
if (!(await page.locator('#rcnext').isDisabled())) errors.push('recovery: a wrong code let Next on')
await page.tap('[data-act=fillRc]')
if (await page.locator('#rcnext').isDisabled()) errors.push('recovery: the right code did not let Next on')
await page.tap('#rcnext'); await page.tap('[data-act=sign]')
await page.tap('[data-act=touch]'); await page.tap('[data-act=sign]'); await page.tap('[data-act=touch]')
await page.tap('[data-go="start:4"]')
if (!(await text()).includes('Friday table is ready')) errors.push('start: not ready')
console.log('ok   starting a group')

// Adding a device end to end, then the result box and the Removed fold on a member's page, until Settings is left.
await page.evaluate(() => window.MEMBERS.go('add:0'))
await page.tap('[data-go="add:1"]'); await page.tap('[data-go="add:2"]'); await page.tap('[data-go="add:3"]')
await page.tap('[data-act=sign]'); await page.tap('[data-act=touch]')
if (!(await text()).includes('Tobin was added')) errors.push('add: no result box')
await page.evaluate(() => window.MEMBERS.setSide('other'))
if (!(await text()).includes('Tobin was added')) errors.push('add: no result box for others')
await page.tap('summary'); if (!(await page.locator('.fold[open]').count())) errors.push('fold does not open')
await page.tap('[data-act=back]'); await page.tap('[data-go="group:0"]')
if ((await text()).includes('Tobin was added')) errors.push('result box stayed after leaving Settings')
console.log('ok   adding a device')

// Removing a device makes a waiting-edits row; adding the edits removes it.
await page.evaluate(() => window.MEMBERS.go('remove:0', 'admin'))
await page.tap('[data-act=pickRemove][data-arg=d3]'); await page.tap('[data-act=sign]'); await page.tap('[data-act=touch]')
if (!(await text()).includes('Caspian’s tablet was removed')) errors.push('remove: no result')
await page.evaluate(() => window.MEMBERS.go('waiting:0'))
await page.tap('[data-act=sign]'); await page.tap('[data-act=touch]')
await page.evaluate(() => window.MEMBERS.go('group:0', 'admin'))
if ((await text()).includes('waiting edits')) errors.push('waiting edits row stayed')
console.log('ok   removing and waiting edits')

// The two panels, and a snapshot's fold of names.
await page.tap('[data-arg=screens]'); if (!(await page.locator('#index button.go').count())) errors.push('no screens index'); await shot('index')
await page.tap('#index [data-go="fresh:0"]')
await page.tap('[data-act=pickSource][data-arg="1"]'); await page.tap('[data-go="fresh:1"]'); await page.tap('summary'); await shot('fresh-names')
await page.tap('[data-arg=questions]'); if ((await page.locator('.question').count()) < 3) errors.push('no questions'); await shot('questions')

// Side by side on a wide window.
await page.setViewportSize({ width: 1100, height: 800 })
await page.evaluate(() => { window.MEMBERS.go('add:3'); window.MEMBERS.setPair(true) })
if ((await page.locator('.phone').count()) !== 2) errors.push('side by side shows no two screens')
await shot('pair'); 
await browser.close(); server.close()
if (errors.length) { console.error(errors); process.exit(1) }
console.log('No errors in the console')
