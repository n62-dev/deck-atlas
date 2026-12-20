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
await page.tap('#rcnext')
// The device's own passkey is the default: Start stays off until it is set up; the other ways are offered under it.
if (await page.locator('[data-act=startWith]').count()) errors.push('passkey: Start is shown before a passkey was set up')
for (const t of ['Set up a passkey on this device', 'Use security keys instead', 'Start without a passkey']) if (!(await text()).includes(t)) errors.push(`passkey: missing "${t}"`)
if (!(await page.locator('.kit-button.primary:has-text("Set up a passkey on this device")').count())) errors.push('passkey: the device passkey is not the main button')
await page.tap('button:has-text("Set up a passkey on this device")'); await page.tap('[data-act=touch]')
if (await page.locator('[data-act=startWith]').isDisabled()) errors.push('passkey: Start stayed off after the passkey')
await page.tap('[data-act=startWith]')
if (!(await text()).includes('Friday table is ready')) errors.push('start: not ready')
if ((await text()).includes('Admin actions: no passkey')) errors.push('start: red line shown with a passkey')
if (!(await text()).includes('1 passkey')) errors.push('start: passkeys row missing')
if ((await page.evaluate(() => window.MEMBERS.state().passkeys.map(p => p.name).join())) !== 'Passkey on this device') errors.push('start: the device passkey is not named')
console.log('ok   starting a group with the device passkey')

// Security keys instead: each is named (the button stays off without a name), two are advised, no device passkey is listed.
await page.evaluate(() => { window.MEMBERS.state().f.devKey = false; window.MEMBERS.go('start:3') })
await page.tap('button:has-text("Use security keys instead")')
if (!(await page.locator('[data-act=startWith]').isDisabled())) errors.push('keys: Start is on with no key')
if (!(await page.locator('[data-act=sign]').isDisabled())) errors.push('keys: Add is on with no name')
if ((await page.locator('[data-field=newKeyName]').getAttribute('maxlength')) !== '20') errors.push('keys: the name is not limited to 20')
for (const name of ['YubiKey A', 'YubiKey B']) {
  await page.fill('[data-field=newKeyName]', name); await page.tap('[data-act=sign]'); await page.tap('[data-act=touch]')
}
if (!(await text()).includes('YubiKey B')) errors.push('keys: two named keys not listed')
if (await page.locator('[data-act=startWith]').isDisabled()) errors.push('keys: Start stayed off after a key')
await shot('start-keys')
await page.tap('[data-act=startWith]')
if ((await page.evaluate(() => window.MEMBERS.state().passkeys.map(p => `${p.kind}:${p.name}`).join())) !== 'key:YubiKey A,key:YubiKey B') errors.push('keys: the list holds a device passkey or wrong names')
if (!(await text()).includes('2 passkeys')) errors.push('keys: passkeys row missing')
console.log('ok   starting a group with security keys')

// The admin panel's Passkeys screen: switch from the device passkey to a named security key and remove the first, each asking for a listed passkey.
await page.evaluate(() => { window.MEMBERS.state().passkeys = [{ name: 'Passkey on this device', kind: 'device' }]; window.MEMBERS.go('passkeys:0', 'admin') })
if (!(await page.locator('.kit-button.red:has-text("Remove")').count())) errors.push('passkeys: no Remove per passkey')
await page.tap('button:has-text("Add a security key")')
if (!(await page.locator('[data-act=sign]').isDisabled())) errors.push('passkeys: Add is on with no name')
await page.fill('[data-field=keyName]', 'YubiKey C'); await page.tap('[data-act=sign]')
if (!(await page.locator('#lock .sheet').count())) errors.push('passkeys: adding a key did not open the sheet')
await page.tap('[data-act=touch]')
if (!(await text()).includes('YubiKey C was added')) errors.push('passkeys: no result for the new key')
if ((await page.locator('.kit-button.red:has-text("Remove")').count()) !== 2) errors.push('passkeys: not a Remove per passkey')
await shot('passkeys-both')
await page.locator('.listrow:has-text("Passkey on this device") .kit-button.red').tap()
if (!(await page.locator('#lock .sheet').count())) errors.push('passkeys: removing did not ask for a passkey')
await page.tap('[data-act=touch]')
const left = await page.evaluate(() => window.MEMBERS.state().passkeys.map(p => p.name).join())
if (left !== 'YubiKey C') errors.push(`passkeys: after switching the list is ${left}`)
if (!(await text()).includes('Passkey on this device was removed')) errors.push('passkeys: no result for the removal')
// And back: the device's own passkey is offered only while the list has none.
await page.tap('button:has-text("Add a passkey on this device")'); await page.tap('[data-act=touch]')
if ((await page.locator('button:has-text("Add a passkey on this device")').count())) errors.push('passkeys: the device passkey is offered twice')
console.log('ok   switching passkeys')

// Starting without a passkey: the grey link, the question (safe choice first, risky one red), then the red line and Add a passkey.
await page.evaluate(() => { window.MEMBERS.state().f.devKey = false; window.MEMBERS.go('start:3') })
await page.tap('button:has-text("Start without a passkey")')
const ask = await text()
for (const t of ['Anyone who has this device unlocked, or harmful software on it, can add or remove devices. Your recovery code can undo that. You can add a passkey later in the admin panel.', 'Set up a passkey', 'Start without one']) if (!ask.includes(t)) errors.push(`skip: missing "${t}"`)
if (!(await page.locator('.confirm-buttons .kit-button.red:has-text("Start without one")').count())) errors.push('skip: the risky button is not red')
if (!(await page.locator('.confirm-buttons .kit-button.primary:has-text("Set up a passkey")').count())) errors.push('skip: the safe button is not the main one')
await page.tap('[data-act=startWithout]')
if (!(await text()).includes('Admin actions: no passkey')) errors.push('skip: no red line')
await shot('no-passkey')
console.log('ok   starting without a passkey')

// Adding a device end to end, then the result box and the Removed fold on a member's page, until Settings is left.
await page.evaluate(() => window.MEMBERS.go('add:0'))
await page.evaluate(() => window.MEMBERS.state().passkeys.push({ name: 'Passkey on this device', kind: 'device' }))
await page.tap('[data-go="add:1"]'); await page.tap('[data-go="add:2"]'); await page.tap('[data-go="add:3"]')
// Tobin has one device, so both get a label, and the button stays off until both are typed.
for (const k of ['label0', 'label']) {
  await page.fill(`[data-field=${k}]`, '')
  if (!(await page.locator('[data-act=sign]').isDisabled())) errors.push(`add: the button is on with no ${k}`)
  await page.fill(`[data-field=${k}]`, k === 'label' ? 'tablet' : 'main')
}
if (await page.locator('[data-act=sign]').isDisabled()) errors.push('add: the button is off with both labels')
await page.tap('[data-act=sign]'); await page.tap('[data-act=touch]')
if (!(await text()).includes('Tobin was added')) errors.push('add: no result box')
await page.evaluate(() => window.MEMBERS.setSide('other'))
if (!(await text()).includes('Tobin was added')) errors.push('add: no result box for others')
await page.tap('summary'); if (!(await page.locator('.fold[open]').count())) errors.push('fold does not open')
await page.tap('[data-act=back]'); await page.tap('[data-go="group:0"]')
if ((await text()).includes('Tobin was added')) errors.push('result box stayed after leaving Settings')
const devs = await page.evaluate(() => window.MEMBERS.state().devices.filter(d => d.who === 'Tobin').map(d => d.label))
if (devs.join() !== 'main,tablet') errors.push(`add: labels are ${devs}`)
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

// Dropping waiting edits: red button, the question, the passkey is asked for, the row is gone.
await page.evaluate(() => window.MEMBERS.go('waiting:0')); await page.tap('[data-act=seedWaiting]')
if (!(await page.locator('.kit-button.red:has-text("Drop them")').count())) errors.push('waiting: no red Drop them')
await shot('waiting-row'); await page.tap('[data-act=askDrop]')
if (!(await text()).includes('Your passkey is needed')) errors.push('drop: no word about the passkey')
await page.tap('.confirm .kit-button.red')
if (!(await page.locator('#lock .sheet').count())) errors.push('drop: the passkey was not asked for')
await page.tap('[data-act=touch]')
if (!(await text()).includes('were dropped')) errors.push('drop: no result')
await page.evaluate(() => window.MEMBERS.go('group:0', 'admin'))
if ((await text()).includes('waiting edits')) errors.push('drop: the row stayed')
console.log('ok   dropping waiting edits')

// Adding a server: the label is required.
await page.evaluate(() => window.MEMBERS.go('server:2', 'admin'))
if (!(await page.locator('[data-act=sign]').isDisabled())) errors.push('server: the button is on with no label')
await page.fill('[data-field=serverLabel]', 'hall')
if (await page.locator('[data-act=sign]').isDisabled()) errors.push('server: the button stayed off after typing')
console.log('ok   adding a server')

// Without a passkey on the list the admin device signs alone: no sheet; Add a passkey does open one and removes the red line.
await page.evaluate(() => { window.MEMBERS.state().passkeys = []; window.MEMBERS.go('group:0', 'admin') })
await page.tap('button:has-text("Add a passkey")')
if (!(await page.locator('#lock .sheet').count())) errors.push('add a passkey: no sheet')
await page.tap('[data-act=touch]')
if ((await text()).includes('Admin actions: no passkey')) errors.push('add a passkey: the red line stayed')
await page.evaluate(() => { window.MEMBERS.state().passkeys = []; window.MEMBERS.go('fresh:1', 'admin') })
await page.tap('[data-act=sign]')
if (await page.locator('#lock .sheet').count()) errors.push('no passkey: the sheet opened for a Fresh start')
console.log('ok   no passkey on the list')

// The two panels, and a snapshot's fold of names.
await page.tap('[data-arg=screens]'); if (!(await page.locator('#index button.go').count())) errors.push('no screens index'); await shot('index')
await page.tap('#index [data-go="fresh:0"]')
await page.tap('[data-act=pickSource][data-arg="1"]'); await page.tap('[data-go="fresh:1"]'); await page.tap('summary'); await shot('fresh-names')
await page.tap('[data-arg=questions]'); if ((await page.locator('.question').count()) || !(await page.locator('#panel').innerText()).includes('No open questions')) errors.push('the questions panel does not say No open questions'); await shot('questions')

// Side by side on a wide window.
await page.setViewportSize({ width: 1100, height: 800 })
await page.evaluate(() => { window.MEMBERS.go('add:3'); window.MEMBERS.setPair(true) })
if ((await page.locator('.phone').count()) !== 2) errors.push('side by side shows no two screens')
await shot('pair'); 
await browser.close(); server.close()
if (errors.length) { console.error(errors); process.exit(1) }
console.log('No errors in the console')
