// Tries the Atlas, Chronicle and Settings mockups in Chromium at phone size and on a computer: node mockups/check-areas.mjs [folder for pictures]
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'

const folder = process.argv[2]
const browser = await chromium.launch()
const errors = []

/** The app on one example group, opened on the given area. */
async function open(area, { group = 'normal', width = 390, height = 800 } = {}) {
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: width < 900, colorScheme: 'dark' })).newPage()
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => message.type() === 'error' && errors.push(message.text()))
  page.setDefaultTimeout(5000)
  await page.goto(`${new URL('3-atlas.html', import.meta.url).href}?asked=1&home=tabs&group=${group}`)
  await page.click(`#tabs [data-go=${area}]`)
  await page.addStyleTag({ content: '* { transition:none !important; animation:none !important }' })
  return Object.assign(page, {
    picture: name => folder && page.screenshot({ path: `${folder}/${name}.png` }),
    /** Nothing sticks out sideways, in the page or in a page on top of it. */
    noOverflow: async what => assert.deepEqual(await page.evaluate(() => {
      const wide = document.documentElement.clientWidth, top = [...document.querySelectorAll('.sub')].at(-1) ?? [...document.querySelectorAll('.area')].filter(area => !area.hidden).at(-1)
      return [document.documentElement.scrollWidth > wide, ...[...top.querySelectorAll('*')].filter(el => !el.closest('.chips, svg') && el.getBoundingClientRect().right > wide + 1 && getComputedStyle(el).display !== 'none').map(el => el.className || el.tagName)]
    }), [false], `${what}: sticks out sideways`),
  })
}
async function test(name, run) { await run(); console.log('ok  ', name) }
const center = async locator => { const box = await locator.boundingBox(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 } }

// ---------- Atlas ----------
await test('atlas: list with a folded group of decks without details', async () => {
  const page = await open('atlas')
  assert.equal(await page.locator('.decks > .deck').count(), 15)
  assert.equal(await page.locator('.plain .deck').count(), 3)
  assert.equal(await page.locator('.plain').getAttribute('open'), null)
  await page.picture('atlas-list'); await page.noOverflow('list')
})
await test('atlas: search and filters work together, on the list and the map', async () => {
  const page = await open('atlas')
  await page.fill('#deck-search', 'wren aggro')
  assert.deepEqual(await page.locator('.deck b').allTextContents(), ['Krenko'])
  await page.fill('#deck-search', ''); await page.tap('[data-player="p1"]')
  assert.equal(await page.locator('.deck').count(), 3)
  await page.tap('[data-show=map]')
  assert.equal(await page.locator('.dot:not(.faded)').count(), 2)          // the third has no style
  assert.ok(await page.locator('.map .name:not(.faded)').count() >= 2)
  assert.equal(await page.textContent('.off-map'), '1 deck has no style yet and isn’t on the map.')
  await page.picture('atlas-map-wren')
  await page.tap('[data-clear]'); assert.equal(await page.locator('.dot.faded').count(), 0)
  assert.equal(await page.locator('.map .name').count(), 0)                // on a phone, names only for what a filter found or a tap chose
  await page.tap('[data-archetype=combo]'); await page.tap('[data-show=list]')
  assert.deepEqual(await page.locator('.deck b').allTextContents(), ['Korvold', 'Niv-Mizzet', 'Thrasios + Tymna', 'Zada'])   // a tie counts for both archetypes
})
await test('atlas: a tap on the map picks the nearest dot, or offers the ones close together', async () => {
  const page = await open('atlas'); await page.tap('[data-show=map]')
  const dots = page.locator('.dot circle:not(.halo)')
  const all = await Promise.all((await dots.all()).map(center))
  const alone = all.find(a => all.every(b => b === a || Math.hypot(a.x - b.x, a.y - b.y) > 30))      // a dot with nobody near it
  await page.touchscreen.tap(alone.x + 8, alone.y + 8)                                              // not quite on it: 24 pixels around count
  assert.equal(await page.locator('.chosen-deck').count(), 1); assert.equal(await page.locator('.map .name').count(), 1)
  const [a, b] = all.flatMap(p => all.filter(q => q !== p).map(q => [p, q])).sort((m, n) => Math.hypot(m[0].x - m[1].x, m[0].y - m[1].y) - Math.hypot(n[0].x - n[1].x, n[0].y - n[1].y))[0]   // the two closest
  await page.touchscreen.tap((a.x + b.x) / 2, (a.y + b.y) / 2)
  assert.equal(await page.locator('.which .deck').count(), 2)
  await page.picture('atlas-which')
  await page.tap('.which .deck >> nth=0'); assert.equal(await page.locator('.chosen-deck').count(), 1)
  await page.picture('atlas-card')
})
await test('atlas: deck page, and who may change a deck', async () => {
  const page = await open('atlas')
  await page.fill('#deck-search', 'krenko'); await page.tap('.deck')          // Wren's own
  assert.ok(await page.locator('.sub [data-change]').count() >= 1)
  await page.picture('atlas-deck'); await page.noOverflow('deck page')
  await page.goBack(); assert.equal(await page.locator('.sub').count(), 0)    // Android's back button
  await page.fill('#deck-search', 'thrasios'); await page.tap('.deck')        // Tobin's
  assert.equal(await page.locator('.sub [data-change]').count(), 0)
  await page.goBack(); await page.fill('#deck-search', 'yuriko'); await page.tap('.deck')   // Fenn doesn't use the app
  assert.equal(await page.locator('.sub [data-change]').count(), 1)
})
await test('atlas: adding a deck, the same owner and commander, and the style', async () => {
  const page = await open('atlas')
  await page.tap('[data-add]')
  assert.equal(await page.locator('#e-save').isDisabled(), true)
  await page.fill('#e-commander', 'krenko, mob boss')
  assert.equal(await page.inputValue('#e-label'), 'krenko')
  assert.match(await page.textContent('#e-dup'), /You already have this deck/)
  assert.match(await page.textContent('[data-opendup]'), /Open your Krenko/); assert.equal(await page.locator('#e-save').isVisible(), false)
  await page.picture('atlas-add-duplicate')
  await page.tap('[data-anyway]')                                               // a real second Krenko
  assert.equal(await page.locator('#e-dup .dup').count(), 0); assert.equal(await page.locator('#e-save').isVisible(), true)
  assert.equal(await page.locator('[data-owner]').count(), 0)                  // a new deck is the user's own, the other owners are one tap away
  await page.tap('[data-who]')
  await page.tap('[data-owner="p2"]'); assert.equal(await page.locator('#e-dup .dup').count(), 0)   // another owner may have the same commander
  await page.fill('#e-commander', 'Kraum'); await page.tap('[data-suggest="Kraum, Ludevic’s Opus"]')
  assert.equal(await page.inputValue('#e-label'), 'Kraum')
  await page.tap('#e-style')
  assert.equal(await page.textContent('#left'), '100 left to give')
  assert.equal(await page.textContent('#use'), 'Leave the style empty')       // all four empty may be saved
  await page.picture('atlas-style-empty')
  for (const s of ['aggro', 'aggro', 'aggro', 'combo']) await page.tap(`[data-step=${s}][data-by="5"]`)
  assert.equal(await page.textContent('#left'), '80 left to give'); assert.equal(await page.locator('#use').isDisabled(), true)
  for (let i = 0; i < 16; i++) await page.tap('[data-step=midrange][data-by="5"]')
  assert.equal(await page.textContent('#left'), 'All 100 given'); assert.equal(await page.locator('[data-step=aggro][data-by="5"]').isDisabled(), true)
  await page.picture('atlas-style-full'); await page.noOverflow('style')
  await page.tap('#use'); await page.waitForSelector('#e-style .bar')
  await page.picture('atlas-add'); await page.tap('#e-save')
  await page.waitForSelector('#toast'); assert.match(await page.textContent('#toast'), /Added Kraum/)
  assert.equal(await page.locator('.deck.on b').textContent(), 'Kraum')
})
await test('atlas: holding + keeps counting, one finger at a time, and stops when lifted', async () => {
  const page = await open('atlas')
  await page.tap('[data-add]'); await page.tap('#e-style')
  const cdp = await page.context().newCDPSession(page), touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points })
  const mid = await center(page.locator('[data-step=midrange][data-by="5"]')), aggro = await center(page.locator('[data-step=aggro][data-by="5"]'))
  await touch('touchStart', [{ ...mid, id: 1 }]); await page.waitForTimeout(1000)
  await touch('touchStart', [{ ...mid, id: 1 }, { ...aggro, id: 2 }]); await page.waitForTimeout(300)   // a second finger doesn't start a second count
  await touch('touchEnd', [{ ...mid, id: 1 }])
  const held = Number(await page.textContent('#v-midrange'))
  assert.ok(held >= 20 && held <= 45, `held to ${held}`); assert.equal(await page.textContent('#v-aggro'), '0')
  await touch('touchEnd', []); await page.waitForTimeout(500)
  assert.equal(Number(await page.textContent('#v-midrange')), held)                                      // nothing counts after lifting
  await touch('touchStart', [{ ...mid, id: 3 }]); await page.waitForTimeout(4000); await touch('touchEnd', [])
  assert.equal(await page.textContent('#left'), 'All 100 given')                                        // and it stops at 100
})
for (const [group, rows] of [['empty', 0], ['many', 58], ['long', 15]]) await test(`atlas: ${group} group`, async () => {
  const page = await open('atlas', { group })
  if (rows) assert.ok(await page.locator('.deck').count() >= Math.min(rows, 15))
  else assert.match(await page.textContent('.empty'), /No decks yet/)
  await page.picture(`atlas-list-${group}`); await page.noOverflow(`${group} list`)
  if (rows) { await page.tap('[data-show=map]'); await page.picture(`atlas-map-${group}`) }
  if (group === 'long') { await page.tap('[data-show=list]'); await page.tap('.deck >> nth=0'); await page.picture('atlas-deck-long'); await page.noOverflow('long deck page') }
  if (group === 'empty') { await page.tap('[data-add]'); await page.picture('atlas-add-empty'); await page.noOverflow('empty form') }
})
await test('atlas: on a computer the map and the list sit side by side, and pointing links them', async () => {
  const page = await open('atlas', { width: 1280, height: 800 })
  assert.ok(await page.locator('.side').isVisible() && await page.locator('.decks').isVisible())
  assert.equal(await page.locator('#atlas .seg').isVisible(), false)
  await page.hover('.decks .deck >> nth=3'); assert.equal(await page.locator('.dot.near').count(), 1)
  await page.click('.decks .deck >> nth=3'); assert.equal(await page.locator('.chosen-deck').count(), 1)
  await page.picture('atlas-computer')
  const group = await open('atlas', { width: 1280, height: 800, group: 'many' }); await group.picture('atlas-computer-many')
})

console.log(errors.length ? `Errors:\n${errors.join('\n')}` : 'No errors in the console')
await browser.close()
process.exit(errors.length ? 1 : 0)
