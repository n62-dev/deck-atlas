// Measures what the B5 backgrounds (home-flows.js, one SVG redrawn by script) and B6 (home-pipes.js, still pipes) cost in Chromium with the CPU slowed 4 times: node mockups/measure-flows.mjs
// For each variant: B5's redraws a second (B6 has none: its flow is a compositor animation, or a CSS dash in B6b), the drawing's script time per update (mean and worst) and the page's main thread busy time a second
// (Chromium's TaskDuration: script, style, layout, paint). Rastering the lines happens on other threads (on a phone the GPU's) and is not in
// these numbers.
import { chromium } from '@playwright/test'

const SECONDS = 8, PICKS = 'socket=S2&font=F4&ring=R41&layout=L2&ease=E3'
const CASES = [['B0 (no background)', ''], ...['B5a', 'B5b', 'B5c', 'B6a', 'B6b', 'B6c', 'B6d'].flatMap(b => [[`${b} real speed`, `bg=${b}&bgmove=1`], [`${b} × 10`, `bg=${b}&bgmove=1&speed=10`], [`${b} choosing`, `bg=${b}&bgmove=1&view=choosing&lights=4`]])]
const browser = await chromium.launch()
console.log('case                     updates/s  draw ms (mean, worst)  main thread ms/s')
for (const [name, query] of CASES) {
  const page = await (await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.75 })).newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const cdp = await page.context().newCDPSession(page)
  await page.goto(`${new URL('home-frame.html', import.meta.url).href}?${PICKS}&${query}`)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await cdp.send('Performance.enable')
  await page.waitForTimeout(2000)
  const busy = async () => (await cdp.send('Performance.getMetrics')).metrics.find(m => m.name === 'TaskDuration').value
  await page.evaluate(() => window.flowStats && Object.assign(window.flowStats, { draws: 0, ms: 0, worst: 0 }))
  const before = await busy()
  await page.waitForTimeout(SECONDS * 1000)
  const task = ((await busy()) - before) * 1000 / SECONDS
  const s = await page.evaluate(() => window.flowStats ?? { draws: 0, ms: 0, worst: 0 })
  console.log(`${name.padEnd(25)}${(s.draws / SECONDS).toFixed(1).padStart(8)}  ${(s.ms / (s.draws || 1)).toFixed(2).padStart(9)}  ${s.worst.toFixed(1).padStart(6)}  ${task.toFixed(0).padStart(14)}${errors.length ? '  ERRORS ' + errors.join(' | ') : ''}`)
  await page.context().close()
}
await browser.close()
