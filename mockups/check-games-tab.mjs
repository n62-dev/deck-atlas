// Opens games-tab.html from a static server rooted at mockups/ at phone size, shows each version, fails on console errors or sideways overflow.
// node mockups/check-games-tab.mjs [folder for pictures]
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
await page.goto(`http://localhost:${port}/games-tab.html?v=1`)
for (const view of ['games-a', 'games-b', 'h2h-a', 'h2h-b']) {
  await page.tap(`[data-view=${view}]`)
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
  if (wide) errors.push(`${view}: sticks out sideways`)
  if (folder) await page.screenshot({ path: `${folder}/games-tab-${view}.png`, fullPage: true })
  console.log('ok  ', view)
}
await page.tap('[data-view=games-a]'); await page.tap('[data-evening="1"]')
if (await page.locator('.game-a').count() !== 9) errors.push('games A: opening the second evening')

await browser.close(); server.close()
if (errors.length) { console.error(errors); process.exit(1) }
console.log('No errors in the console')
