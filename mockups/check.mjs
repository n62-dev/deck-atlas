// Tries the mockups in Chromium at phone size: node mockups/check.mjs [folder for pictures]
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'

const NAMES = ['Wren', 'Tobin', 'Isolde', 'Caspian', 'Odette', 'Fenn']
/** Phones the table and the home screen must fit on, from small to large. */
const SIZES = [{ width: 360, height: 620 }, { width: 360, height: 640 }, { width: 375, height: 667 }, { width: 390, height: 800 }, { width: 412, height: 915 }]
const folder = process.argv[2]
const browser = await chromium.launch()
const errors = []
let graveProblems = 0

/** A running game. Tobin always has two commanders. */
async function table(count, { type = count === 2 ? 'duel' : 'ffa', width = 390, height = 800, first = 0, dir = 1, bonus = false } = {}) {
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: true, colorScheme: 'dark' })).newPage()
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(5000)
  // How far a box is from a button's shape (below 0: inside it). The big button is a long bar with round ends at 5 and 6 players, round otherwise.
  await page.addInitScript(() => { window.reach = (b, r) => {
    const rc = b.height > b.width * 1.3 ? .35 * b.width : Math.min(b.width, b.height) / 2, inner = { left: b.left + rc, right: b.right - rc, top: b.top + rc, bottom: b.bottom - rc }
    return Math.hypot(Math.max(inner.left - r.right, r.left - inner.right, 0), Math.max(inner.top - r.bottom, r.top - inner.bottom, 0)) - rc } })
  await page.goto(new URL('2-game.html', import.meta.url).href)
  const seats = NAMES.slice(0, count).map((name, i) => ({ name, deck: i === 1 ? 'Thrasios, Triton Hero + Tymna the Weaver' : name, commanders: i === 1 ? 2 : 1 }))
  await page.evaluate(game => sessionStorage.setItem('mockup-game', JSON.stringify(game)), { type, life: 40, first, dir, bonus, look: 'system', seats })
  await page.reload()
  const cdp = await page.context().newCDPSession(page)
  return Object.assign(page, {
    life: i => page.textContent(`[data-i="${i}"] .life`).then(Number),
    turnNow: async () => `${await page.evaluate(() => turn)} ${await page.textContent('.name.active b')}`,
    field: i => page.tap(`[data-i="${i}"] .field`),
    press: name => page.tap(`#pw [data-pw="${name}"]`),
    damage: (j, k = 0) => `#pw [data-kind=damage][data-j="${j}"][data-k="${k}"]`,
    touch: (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints }),
    finger: async (selector, id) => { const r = await page.locator(selector).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 4, id } },
    picture: name => folder && page.screenshot({ path: `${folder}/${name}.png` }),
  })
}
/** Every test starts with no other page open: the pages left behind keep animating and slow the next one to a crawl, and a slow page
 *  turns a quick tap into a hold. */
async function test(name, run) {
  await run(); console.log('ok  ', name)
  for (const context of browser.contexts()) await context.close()
}

await test('start screen: last table, then the game', async () => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true })).newPage()
  await page.goto(new URL('1-start.html', import.meta.url).href)
  await page.tap('#again'); await page.tap('[data-count="5"]'); await page.tap('#start')
  await page.waitForURL('**/2-game.html')
  assert.equal(await page.locator('.seat').count(), 5)
})
await test('several fingers at once, holding, sliding off', async () => {
  const page = await table(4)
  const [a, b, c] = [await page.finger('[data-i="0"] .minus', 1), await page.finger('[data-i="2"] .minus', 2), await page.finger('#middle', 3)]
  await page.touch('touchStart', [a]); await page.touch('touchStart', [a, b]); await page.touch('touchStart', [a, b, c])
  await page.touch('touchEnd', [b]); await page.touch('touchEnd', [c]); await page.touch('touchEnd', [a])
  assert.deepEqual([await page.life(0), await page.life(2), await page.turnNow()], [39, 39, '1 Tobin'])
  await page.touch('touchStart', [a]); await page.waitForTimeout(600); await page.touch('touchEnd', [])
  const held = await page.life(0); assert.equal(held, 34); await page.waitForTimeout(700); assert.equal(await page.life(0), held)
  await page.touch('touchStart', [a]); await page.touch('touchMove', [{ ...a, x: 380, y: 700 }]); await page.touch('touchEnd', [])
  assert.equal(await page.life(0), held)
  await page.tap('#middle'); assert.equal(await page.turnNow(), '1 Isolde')
})
await test('turns count up, also when the first player is out', async () => {
  const page = await table(4)
  for (let i = 0; i < 4; i++) await page.tap('#middle')
  assert.equal(await page.turnNow(), '2 Wren')
  await page.field(0); await page.press('out'); await page.tap('[data-how="gave up"]')
  assert.equal(await page.turnNow(), '2 Tobin')
  for (let i = 0; i < 3; i++) await page.tap('#middle')
  assert.equal(await page.turnNow(), '3 Tobin')
})
await test('player window: damage with life, correcting, markers, undo of everything', async () => {
  const page = await table(4)
  await page.field(0)
  for (let i = 0; i < 3; i++) await page.tap(page.damage(2))
  await page.tap(page.damage(1, 1)); assert.equal(await page.life(0), 36)
  await page.touch('touchStart', [await page.finger(page.damage(2), 1)]); await page.waitForTimeout(600); await page.touch('touchEnd', [])
  await page.tap('[data-pw=step][data-by="-1"]'); assert.equal(await page.life(0), 37)
  await page.press('back')
  for (const name of ['monarch', 'initiative', 'ascend', 'sky']) await page.press(name)
  for (const kind of ['energy', 'treasure', 'poison', 'rad', 'tax']) await page.tap(`#pw [data-kind=${kind}]`)
  await page.picture('window'); await page.press('close')
  await page.tap('[data-strip=menu]'); await page.picture('menu')
  for (let i = 0; i < 40 && await page.isEnabled('[data-pw=undo]'); i++) await page.press('undo')
  assert.deepEqual(await page.evaluate(() => [extras, seats.map(s => [s.life, s.poison, s.energy, s.treasure, s.rad, s.ascend, ...s.tax, ...s.damage.flat()].reduce((sum, n) => sum + Number(n), 0))]),
    [{ monarch: null, initiative: null, sky: null }, [40, 40, 40, 40]])
})
await test('21 commander damage asks "Out?"', async () => {
  const page = await table(4)
  await page.field(2); await page.evaluate(() => { seats[2].damage[0][0] = 20 }); await page.tap(page.damage(0))
  assert.match(await page.textContent('#pw h3'), /21 commander damage. Out/); await page.picture('ask'); await page.press('ask-yes'); assert.equal(await page.locator('.is-out').count(), 1)
})
await test('life stops at 0, "Out?" comes at once and ignores a finger still tapping', async () => {
  const page = await table(4), minus = { position: { x: 60, y: 60 } }
  await page.evaluate(() => { seats[0].life = 2; show() })
  await page.tap('[data-i="0"] .minus', minus); await page.tap('[data-i="0"] .minus', minus)
  assert.deepEqual([await page.life(0), await page.isVisible('[data-i="0"] .ask')], [0, true])
  const r = await page.locator('[data-i="0"] .yes').boundingBox(), finger = { x: r.x + r.width / 2, y: r.y + r.height / 2, id: 1 }
  await page.touch('touchStart', [finger]); await page.touch('touchEnd', []); assert.equal(await page.locator('.is-out').count(), 0)
  await page.tap('[data-i="0"] .no'); await page.tap('[data-i="0"] .minus', minus); assert.equal(await page.life(0), 0)
  // Commander damage beyond 0 life, then corrected: 3 life, 5 damage, back to 1 damage leaves 2 life.
  await page.evaluate(() => { seats[2].life = 3; show() }); await page.field(2)
  for (let i = 0; i < 3; i++) await page.tap(page.damage(0))
  await page.press('ask-no'); await page.tap(page.damage(0)); await page.press('ask-no'); await page.tap(page.damage(0)); await page.press('ask-no')
  assert.deepEqual(await page.evaluate(() => [seats[2].life, seats[2].damage[0][0]]), [0, 5])
  await page.touch('touchStart', [await page.finger(page.damage(0), 1)]); await page.waitForTimeout(600); await page.touch('touchEnd', [])
  for (let i = 0; i < 4; i++) await page.tap('[data-pw=step][data-by="-1"]')
  assert.deepEqual(await page.evaluate(() => [seats[2].life, seats[2].damage[0][0]]), [2, 1])
})
await test('gravestones fit on every tile, with the right symbol', async () => {
  for (const count of [2, 3, 4, 5, 6]) for (const size of SIZES) {
    const page = await table(count, size)
    const problems = await page.evaluate(() => {
      const hows = ['10 poison', '21 commander damage', '0 life', 'gave up', 'empty library', 'card effect'], found = []
      for (const cause of Object.values(CAUSES)) cause.lines = ['Sixty characters is the longest line that has to fit in here.']
      seats.forEach((s, i) => { s.out = { turn: 12, how: hows[i], order: i + 1, moment: 0 } }); show()
      for (const el of document.querySelectorAll('.gone')) {
        const tile = el.closest('.seat').getBoundingClientRect()
        for (const part of el.querySelectorAll('.stone, .stone *, .epitaph > *')) { const r = part.getBoundingClientRect()
          if (r.left < tile.left || r.right > tile.right || r.top < tile.top || r.bottom > tile.bottom) found.push(part.className || part.tagName) }
        for (const b of document.querySelectorAll('#strip button')) for (const part of el.querySelectorAll('.stone b, .stone svg, .epitaph > *')) { const r = part.getBoundingClientRect(), s = b.getBoundingClientRect()
          if (reach(s, r) < 0) found.push(`${part.tagName} under strip`) }
      }
      return found
    })
    await page.picture(`grave-${count}-${size.width}x${size.height}`)
    if (problems.length) console.log('    ', count, size.height, [...new Set(problems)].join(', '))
    graveProblems += problems.length
  }
  assert.equal(graveProblems, 0)
})
await test('choosing a deck closes everything; lists face the player, typing is upright', async () => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, colorScheme: 'dark' })).newPage()
  page.on('pageerror', error => errors.push(error.message)); page.setDefaultTimeout(5000)
  const side = () => page.getAttribute('#sheet', 'data-side'), open = () => page.isVisible('#shade')
  await page.goto(new URL('1-start.html', import.meta.url).href)
  await page.tap('[data-seat="0"]'); assert.equal(await side(), 'left'); await page.tap('[data-do=player][data-p="0"]'); assert.equal(await side(), 'left')
  if (folder) await page.screenshot({ path: `${folder}/decks.png` })
  // The list scrolls along the player's own up and down, which is sideways on the phone.
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  await touch('touchStart', [{ x: 200, y: 400 }])
  for (let x = 215; x <= 350; x += 15) { await touch('touchMove', [{ x, y: 400 }]); await page.waitForTimeout(16) }
  await touch('touchEnd', []); await page.waitForTimeout(300)
  assert.ok(await page.$eval('#sheet', el => el.scrollTop > 50)); await page.$eval('#sheet', el => { el.scrollTop = 0 })
  await page.tap('[data-do=deck] >> nth=0'); assert.equal(await open(), false)
  await page.tap('[data-seat="1"]'); assert.equal(await side(), 'right'); await page.tap('[data-do=write]'); assert.equal(await side(), '')
  await page.fill('#sheet input', 'Guest'); await page.tap('#sheet form button'); assert.equal(await side(), 'right')
  await page.tap('[data-do=write]'); await page.fill('#sheet input[name=text]', 'Some deck'); await page.tap('#sheet form button'); assert.equal(await open(), false)
  assert.deepEqual(await page.$$eval('.seat .name', els => els.map(el => el.textContent)), ['Wren', 'Guest'])
})
await test('Two-Headed Giant: a team takes its turn together', async () => {
  const page = await table(4, { type: '2hg', first: null })
  const now = async () => `${await page.evaluate(() => turn)} ${await page.$$eval('.name.active b', els => els.map(el => el.textContent).join('+'))}`
  await page.tap('[data-i="1"] .name'); assert.equal(await now(), '1 Tobin+Isolde'); assert.equal(await page.locator('.may-start').count(), 0)
  await page.tap('#middle'); assert.equal(await now(), '1 Wren+Caspian'); await page.picture('giants')
  await page.tap('#middle'); assert.equal(await now(), '2 Tobin+Isolde')
  await page.tap('[data-strip=menu]'); await page.press('undo'); await page.press('close'); assert.equal(await now(), '1 Wren+Caspian')
})
await test('Two-Headed Giant shares life and poison', async () => {
  const page = await table(4, { type: '2hg' })
  await page.field(0); await page.tap(page.damage(1)); await page.tap('#pw [data-kind=poison]')
  assert.deepEqual(await page.evaluate(() => seats.map(s => [s.life, s.poison])), [[39, 1], [40, 0], [40, 0], [39, 1]])
})
await test('menu: turns round, scrolls, starts over, discards', async () => {
  const page = await table(4)
  await page.evaluate(() => { for (let i = 0; i < 30; i++) nextTurn() })
  await page.tap('[data-strip=menu]'); const side = () => page.getAttribute('#pw', 'data-side')
  const before = await side(); await page.press('flip'); assert.notEqual(await side(), before)
  assert.ok(await page.$eval('.pw-log', el => el.scrollHeight > el.clientHeight))
  await page.press('discard'); await page.picture('discard'); await page.press('menu'); await page.press('close')
  await page.tap('[data-i="0"] .minus', { position: { x: 60, y: 60 } })
  await page.tap('[data-strip=menu]'); await page.press('reset'); await page.press('reset-yes')
  assert.deepEqual([await page.life(0), await page.textContent('#middle b'), await page.locator('.may-start').count()], [40, 'Who starts?', 4])
  await page.tap('[data-strip=plane]'); assert.ok(await page.isVisible('[data-strip=plane].on'))
  await page.tap('[data-strip=menu]'); await page.press('discard'); await page.press('discard-yes'); await page.waitForURL('**/1-start.html')
})
const out = async (page, i) => { await page.field(i); await page.press('out'); await page.tap('[data-how="gave up"]') }
const result = page => page.evaluate(() => JSON.parse(sessionStorage.getItem('mockup-result')))
const placesShown = page => page.$$eval('.end-places li', els => els.map(el => `${el.querySelector('b').textContent} ${el.querySelector('strong').textContent}`))
const waitEnd = page => page.waitForFunction(() => { const el = document.querySelector('#end'); return !el.hidden && !el.style.pointerEvents })
await test('the last knock-out ends the game: saved at once, places, text kept, back to game', async () => {
  const page = await table(4)
  await out(page, 2); await out(page, 0); assert.equal(await page.isVisible('#end'), false)
  await out(page, 3); await waitEnd(page)
  assert.deepEqual([(await result(page)).winners, (await result(page)).kind], [[1], 'Gave up'])
  assert.deepEqual(await placesShown(page), ['1st Tobin', '2nd Caspian', '3rd Wren', '4th Isolde'])
  await page.fill('#end-move', '10 copies of Lightning Strike'); await page.fill('#end-notes', 'Long one')
  await page.tap('[data-kind="Other damage"]'); await page.tap('[data-end=turns][data-by="1"]')
  const { move, notes, kind, turns } = await result(page)
  assert.deepEqual([move, notes, kind, turns, await page.inputValue('#end-move')], ['10 copies of Lightning Strike', 'Long one', 'Other damage', 2, '10 copies of Lightning Strike'])
  await page.tap('[data-end=back]'); assert.deepEqual([await page.isVisible('#end'), await page.locator('.is-out').count(), await result(page)], [false, 2, null])
})
await test('"I win", a draw of those still in, everyone out at once, changing the result', async () => {
  const page = await table(4)
  await out(page, 2); await page.field(1); await page.press('win'); await page.picture('win'); await page.press('win-yes'); await waitEnd(page)
  assert.deepEqual(await placesShown(page), ['1st Tobin', '2nd Wren', '2nd Caspian', '4th Isolde'])
  await page.tap('[data-end=change]'); await page.tap('[data-end=side][data-i="0"]'); await page.picture('end-change')
  assert.deepEqual([(await result(page)).winners, (await result(page)).draw], [[], [1, 0]])
  await page.tap('[data-end=back]')
  await page.tap('[data-strip=menu]'); await page.press('end'); await page.picture('end-menu'); await page.press('end-draw'); await waitEnd(page)
  assert.deepEqual((await result(page)).draw, [0, 1, 3]); assert.equal((await placesShown(page)).at(-1), '4th Isolde')
  const all = await table(3)
  await all.evaluate(() => { seats.forEach(s => { s.life = 0 }); show() })
  for (let i = 0; i < 3; i++) await all.tap('.asking .yes')
  await waitEnd(all); assert.deepEqual((await result(all)).draw, [0, 1, 2])
  const giants = await table(4, { type: '2hg' })
  await out(giants, 1); await waitEnd(giants); assert.deepEqual((await result(giants)).winners, [0, 3])
})
await test('after the game: same table, clear it, bring it back', async () => {
  const page = await table(4)
  await page.evaluate(() => example('end')); await waitEnd(page); await page.picture('end')
  await page.$eval('#end', el => el.scrollTo(0, 9999)); await page.picture('end-below')
  assert.ok(await page.$eval('#end', el => el.scrollWidth <= el.clientWidth))
  await page.tap('[data-end=done]'); await page.waitForURL('**/1-start.html'); await page.picture('start-again')
  const names = () => page.$$eval('.seat .name', els => els.map(el => el.textContent))
  assert.deepEqual(await names(), NAMES.slice(0, 4))
  await page.tap('#clear'); assert.deepEqual(await names(), []); await page.tap('#again'); assert.deepEqual(await names(), NAMES.slice(0, 4))
})
await test('home screen: nothing cut off, no portal at the edge, and its core is the size of the table button', async () => {
  for (const size of SIZES) {
    const page = await (await browser.newContext({ viewport: size, hasTouch: true, colorScheme: 'dark' })).newPage()
    page.on('pageerror', error => errors.push(error.message)); page.setDefaultTimeout(5000)
    await page.goto(new URL('3-atlas.html', import.meta.url).href); await page.waitForTimeout(500)
    if (folder) await page.screenshot({ path: `${folder}/home-${size.width}x${size.height}.png` })
    const found = await page.evaluate(() => {
      const box = el => el.getBoundingClientRect(), problems = [], inside = (el, edge) => { const b = box(el); return b.left >= edge && b.right <= innerWidth - edge && b.top >= 0 && b.bottom <= innerHeight }
      for (const el of document.querySelectorAll('.portal')) if (!inside(el, 10)) problems.push(`${el.dataset.go} portal too near the edge`)
      for (const el of document.querySelectorAll('#home header, #last, #map')) if (!inside(el, 0)) problems.push(`${el.id || el.tagName} cut off`)
      const ring = [...document.querySelectorAll('.portal')].map(box), core = box(document.querySelector('.core'))
      if (ring.some(r => r.left < core.right && core.left < r.right && r.top < core.bottom && core.top < r.bottom)) problems.push('portal on the core')
      const last = box(document.querySelector('#last')); if (ring.some(r => r.bottom > last.top)) problems.push('portal on the last-game button')
      const head = box(document.querySelector('#home header')); if (ring.some(r => r.top < head.bottom)) problems.push('portal on the title')
      return { problems, core: box(document.querySelector('.core')).width }
    })
    assert.deepEqual(found.problems, [], `home ${size.width}x${size.height}`)
    const game = await table(4, size)
    const button = await game.locator('#middle').boundingBox()
    assert.ok(Math.abs(button.width - found.core) <= 1, `core ${found.core} and button ${button.width} at ${size.width}x${size.height}`)
    assert.ok(found.core >= (size.height >= 800 ? 128 : 110), `the core is only ${found.core}px at ${size.width}x${size.height}`)
    console.log('     core', Math.round(found.core), 'at', `${size.width}x${size.height}`)
  }
})
await test('turn order: the arrow on the start screen, both ways, at every table', async () => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true })).newPage()
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(new URL('1-start.html', import.meta.url).href); await page.tap('#again')
  const pills = () => page.$$eval('.seat', els => els.map(el => el.querySelector('.pill').textContent))
  await page.evaluate(() => { state.first = 0; render() })
  assert.deepEqual(await pills(), ['goes first', '2nd', '3rd · scry 1', '4th · 1 mana']); if (folder) await page.screenshot({ path: `${folder}/order.png` })
  await page.tap('#dir'); assert.deepEqual(await pills(), ['goes first', '4th · 1 mana', '3rd · scry 1', '2nd'])
  for (const count of [3, 4, 5, 6]) for (let first = 0; first < count; first++) for (const dir of [1, -1]) {
    const hit = await page.evaluate(([count, first, dir]) => {
      setCount(count); Object.assign(state, { first, dir }); render()
      const a = document.querySelector('#dir').getBoundingClientRect()
      return [...document.querySelectorAll('.seat .name, .seat .deck, .seat .pill, #draw')].filter(el => {
        const b = el.getBoundingClientRect(); return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom }).map(el => el.textContent)
    }, [count, first, dir])
    assert.deepEqual(hit, [], `arrow covers something: ${count} players, first ${first}, direction ${dir}`)
  }
  if (folder) await page.screenshot({ path: `${folder}/order-6.png` })
})
await test('turn order at the table: arrow and places, whoever chose the first player, scry and mana once', async () => {
  const page = await table(4, { first: null, bonus: true })
  const bonus = () => page.$$eval('.bonus.on', els => els.map(el => `${el.closest('.seat').dataset.i} ${el.dataset.bonus}`))
  const places = () => page.$$eval('.seat .name i', els => els.map(el => el.textContent))
  assert.equal(await page.isVisible('.dir'), false)
  await page.tap('[data-i="0"] .name'); await page.picture('second')
  assert.deepEqual(await places(), ['1st', '2nd', '3rd', '4th']); assert.deepEqual(await bonus(), ['2 scry', '3 mana'])
  assert.equal(await page.isVisible('.dir'), true)
  await page.tap('.dir'); assert.deepEqual(await places(), ['1st', '4th', '3rd', '2nd']); assert.deepEqual(await bonus(), ['1 mana', '2 scry'])
  await page.tap('.dir'); await page.tap('.dir'); assert.deepEqual(await bonus(), ['1 mana', '2 scry'])
  await page.tap('#middle'); assert.equal(await page.turnNow(), '1 Caspian')
  assert.deepEqual([await page.isVisible('.dir'), ...await places()], [false, '', '', '', ''])
  await page.tap('#middle'); await page.picture('scry'); await page.tap('#middle'); assert.deepEqual(await bonus(), ['1 mana'])
  await page.tap('.bonus.mana.on'); assert.deepEqual(await bonus(), []); await page.tap('[data-strip=menu]'); await page.press('undo'); assert.deepEqual(await bonus(), ['1 mana'])
  // Chosen on the start screen, the table shows the same.
  const rolled = await table(4, { first: 2, dir: -1, bonus: true })
  assert.deepEqual([await rolled.isVisible('.dir'), ...await rolled.$$eval('.seat .name i', els => els.map(el => el.textContent))], [true, '3rd', '2nd', '1st', '4th'])
  // Undoing the end of the first turn brings the arrow back.
  await rolled.tap('#middle'); assert.equal(await rolled.isVisible('.dir'), false)
  await rolled.tap('[data-strip=menu]'); await rolled.press('undo'); await rolled.press('close'); assert.equal(await rolled.isVisible('.dir'), true)
  // A finger on the arrow while others tap life: nothing is lost.
  const arrowAt = await rolled.locator('.dir').boundingBox()
  const apart = async (selector, id) => {                                          // a point on that half that the arrow doesn't cover
    const r = await rolled.locator(selector).boundingBox()
    for (const f of [.25, .5, .75]) { const p = { x: r.x + r.width / 2, y: r.y + r.height * f, id }; if (Math.hypot(p.x - arrowAt.x - arrowAt.width / 2, p.y - arrowAt.y - arrowAt.height / 2) > arrowAt.width / 2 + 8) return p }
    throw new Error(`the arrow covers all of ${selector}`)
  }
  const [a, b, c] = [await apart('[data-i="0"] .minus', 1), await rolled.finger('.dir', 2), await apart('[data-i="1"] .plus', 3)]
  await rolled.touch('touchStart', [a]); await rolled.touch('touchStart', [a, b]); await rolled.touch('touchStart', [a, b, c])
  await rolled.touch('touchEnd', [a, c]); await rolled.touch('touchEnd', [c]); await rolled.touch('touchEnd', [])
  assert.deepEqual([await rolled.life(0), await rolled.life(1), await rolled.evaluate(() => setup.dir)], [39, 41, 1])
})
await test('turn order at the table: the arrow covers nothing (at most brushes a corner by 12px, on the smallest phones), at every table', async () => {
  for (const size of SIZES) for (const count of [3, 4, 5, 6]) for (const dir of [1, -1]) for (let first = 0; first < count; first++) {
    const page = await table(count, { ...size, first, dir }); await page.waitForTimeout(80)
    const hit = await page.evaluate(count => {
      const a = document.querySelector('.dir').getBoundingClientRect(), round = (r, slack = 12) => Math.hypot(a.x + a.width / 2 - Math.min(r.right, Math.max(r.left, a.x + a.width / 2)), a.y + a.height / 2 - Math.min(r.bottom, Math.max(r.top, a.y + a.height / 2))) < a.width / 2 - slack
      const hub = document.querySelector('#middle').getBoundingClientRect(), near = reach(hub, { left: a.x + a.width / 2, right: a.x + a.width / 2, top: a.y + a.height / 2, bottom: a.y + a.height / 2 })
      const digits = el => { const range = document.createRange(); range.selectNodeContents(el); return range.getBoundingClientRect() }
      const found = [...document.querySelectorAll('.seat .name b, .seat .name i, .seat .field, .seat .bonus.on, #strip button:not(#middle)')].filter(el => round(el.getBoundingClientRect(), count > 4 && el.closest('#strip') ? 19 : 12)).map(el => el.textContent || el.className)
      for (const life of document.querySelectorAll('.seat .life')) if (round(digits(life), 16)) found.push(`life ${life.textContent}`)
      return near < a.width / 2 + 1 ? [...found, 'the big button'] : found
    }, count)
    assert.deepEqual(hit, [], `arrow covers something: ${count} players, ${size.width}x${size.height}, first ${first}, direction ${dir}`)
    await page.context().close()
  }
})
await test('slim device: the arrow stands on the boundary between the first and second player and points across it; the arc goes round with the turns', async () => {
  for (const count of [5, 6]) for (const dir of [1, -1]) for (let first = 0; first < count; first++) {
    const page = await table(count, { first, dir }); await page.waitForTimeout(80)
    const got = await page.evaluate(() => {
      const box = i => document.querySelector(`.seat[data-i="${i}"]`).getBoundingClientRect(), second = (setup.first + (setup.dir ?? 1) + count) % count
      const [a, b] = [box(setup.first), box(second)], arrow = document.querySelector('.dir').getBoundingClientRect(), [x, y] = [arrow.x + arrow.width / 2, arrow.y + arrow.height / 2]
      const stacked = Math.min(a.right, b.right) > Math.max(a.left, b.left)
      const line = stacked ? (Math.min(a.bottom, b.bottom) + Math.max(a.top, b.top)) / 2 : (Math.min(a.right, b.right) + Math.max(a.left, b.left)) / 2
      const turned = +document.querySelector('.dir svg').style.transform.match(/rotate\((.*)rad\)/)[1]
      const want = stacked ? (b.y > a.y ? Math.PI / 2 : -Math.PI / 2) : (b.x > a.x ? 0 : Math.PI)
      return { off: Math.abs((stacked ? y : x) - line), along: stacked ? [x - Math.max(a.left, b.left), Math.min(a.right, b.right) - x] : [y - Math.max(a.top, b.top), Math.min(a.bottom, b.bottom) - y], pointing: Math.cos(turned) * Math.cos(want) + Math.sin(turned) * Math.sin(want) }
    })
    const where = `${count} players, first ${first}, direction ${dir}`
    assert.ok(got.off <= 42, `the arrow is ${got.off}px from the boundary: ${where}`)
    assert.ok(got.along.every(n => n >= 0), `the arrow is beside the boundary, not on it: ${where}`)
    assert.ok(got.pointing > .99, `the arrow points the wrong way: ${where}`)
    // Once the turns run, the arc follows whoever's turn it is: round the outline the way the turns go, never jumping.
    await page.tap('#middle')
    const marks = []
    for (let i = 0; i < count; i++) {
      marks.push(await page.evaluate(() => { const m = document.querySelector('.turnmark'), c = document.querySelector('#middle').getBoundingClientRect(), r = document.querySelector('.seat.turn') ?
        document.querySelector('.seat.turn').getBoundingClientRect() : null
        const path = m.querySelector('.dot'), total = path.getTotalLength(), box = m.getBoundingClientRect(), at = path.getPointAtLength(((m.turned % 360 + 360) % 360) / 360 * total)
        const [px, py] = [box.x + box.width / 2 + at.x, box.y + box.height / 2 + at.y]
        let best = Infinity; for (let k = 0; k < 720; k++) { const q = path.getPointAtLength(k / 720 * total); best = Math.min(best, Math.hypot(box.x + box.width / 2 + q.x - (r.x + r.width / 2), box.y + box.height / 2 + q.y - (r.y + r.height / 2))) }
        return { turned: m.turned, miss: Math.hypot(px - (r.x + r.width / 2), py - (r.y + r.height / 2)) - best } }))
      await page.evaluate(() => nextTurn())
    }
    assert.ok(marks.every(m => m.miss < 4), `the arc is not at the nearest point of the outline to whoever's turn it is: ${where}: ${JSON.stringify(marks)}`)
    const steps = marks.slice(1).map((m, i) => m.turned - marks[i].turned)
    assert.ok(steps.every(n => dir * n > 0 && Math.abs(n) < 180), `the arc jumps or goes backwards: ${where}: ${steps}`)
    await page.context().close()
  }
})
await test('duel: one at the top facing down, one at the bottom; the strip lies across the middle; no arrow', async () => {
  const page = await table(2, { first: null })
  const [top, bottom, button] = await Promise.all(['[data-i="0"]', '[data-i="1"]', '#middle'].map(s => page.locator(s).boundingBox()))
  assert.ok(top.y < bottom.y && Math.abs(top.width - bottom.width) < 1 && top.width > 370)
  assert.ok(Math.abs(button.y + button.height / 2 - (top.y + top.height / 2 + bottom.y + bottom.height / 2) / 2) < 6)
  const ys = await page.$$eval('#strip button', els => els.map(el => Math.round(el.getBoundingClientRect().y + el.getBoundingClientRect().height / 2)))
  assert.equal(new Set(ys).size, 1, 'the strip is one row')
  const turned = sel => page.$eval(sel, el => getComputedStyle(el).transform)
  assert.match(await turned('.top .face'), /^matrix\(-1, /); assert.match(await turned('.bottom .face'), /^matrix\(1, 0, 0, 1, /)
  assert.deepEqual(await page.$$eval('.seat', els => els.map(el => el.className.split(' ')[1])), ['top', 'bottom'])
  await page.tap('[data-i="0"] .name'); await page.waitForTimeout(700)
  assert.equal(await page.$eval('#middle', el => el.style.getPropertyValue('--face')), '180deg')
  assert.deepEqual([await page.isVisible('.dir'), ...await page.$$eval('.seat .name i', els => els.map(el => el.textContent))], [false, '1st', '2nd'])
  await page.tap('#middle'); await page.waitForTimeout(700); assert.equal(await page.$eval('#middle', el => el.style.getPropertyValue('--face')), '0deg')
  assert.equal(await page.life(0), 40)
  await page.tap('[data-i="0"] .plus'); await page.tap('[data-i="1"] .minus'); assert.deepEqual([await page.life(0), await page.life(1)], [41, 39])
  // The window and the menu turn to face a seat.
  await page.field(0); assert.equal(await page.getAttribute('#pw', 'data-side'), 'top'); assert.match(await turned('#pw'), /^matrix\(-1, /); await page.picture('duel-window')
  assert.equal(await page.locator('#pw .pw-place').count(), 1); await page.tap(page.damage(1)); assert.equal(await page.life(0), 40); await page.press('close')
  await page.tap('[data-strip=menu]'); assert.equal(await page.getAttribute('#pw', 'data-side'), 'bottom')
  await page.press('flip'); assert.equal(await page.getAttribute('#pw', 'data-side'), 'top'); await page.picture('duel-menu')
  await page.press('flip'); assert.equal(await page.getAttribute('#pw', 'data-side'), 'bottom')
})
await test('duel on the start screen: top and bottom seats, lists turned to the top seat', async () => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true })).newPage()
  page.on('pageerror', error => errors.push(error.message)); page.setDefaultTimeout(5000)
  await page.goto(new URL('1-start.html', import.meta.url).href); await page.tap('#again'); await page.tap('[data-count="2"]')
  assert.deepEqual(await page.$$eval('.seat', els => els.map(el => el.className.split(' ')[1])), ['top', 'bottom'])
  await page.evaluate(() => { state.first = 1; render() })
  assert.deepEqual([await page.isVisible('#dir').catch(() => false), ...await page.$$eval('.seat .pill', els => els.map(el => el.textContent))], [false, '2nd', 'goes first'])
  const [draw, up, down] = await Promise.all(['#draw', '[data-seat="0"]', '[data-seat="1"]'].map(s => page.locator(s).boundingBox()))
  assert.ok(Math.abs(draw.y + draw.height / 2 - (up.y + up.height + down.y) / 2) < 6)
  await page.tap('[data-seat="0"]'); assert.equal(await page.getAttribute('#sheet', 'data-side'), 'top'); if (folder) await page.screenshot({ path: `${folder}/duel-start-sheet.png` })
  const sheet = await page.locator('#sheet').boundingBox(); assert.ok(sheet.y < 5, 'the list hangs from the top edge')
})
await test('slim device at 5 and 6 players: a bar along the middle that just touches every tile (at 5 also the one at the bottom), buttons above it at 5, round at 3 and 4 and on request', async () => {
  for (const size of SIZES) for (const count of [5, 6]) {
    const page = await table(count, size)
    const g = await page.evaluate(() => {
      const bar = document.querySelector('#middle').getBoundingClientRect(), table = document.querySelector('#table').getBoundingClientRect()
      const depth = [...document.querySelectorAll('.seat')].map(el => { const r = el.getBoundingClientRect(); return Math.min(bar.bottom, r.bottom) - Math.max(bar.top, r.top) })
      return { x: bar.x + bar.width / 2 - table.x - table.width / 2, y: bar.y + bar.height / 2 - table.y - table.height / 2, ratio: bar.height / bar.width, least: Math.min(...depth),
        buttons: [...document.querySelectorAll('#strip button:not(#middle)')].map(b => Math.sign(b.getBoundingClientRect().y - bar.y)) }
    })
    const where = `${count} players, ${size.width}x${size.height}`
    assert.ok(Math.abs(g.x) < 1.5 && (count === 5 || Math.abs(g.y) < 2.5), `the bar is in the middle of the table: ${where} ${g.x} ${g.y}`)
    assert.ok(g.ratio > 3.5, `a long bar: ${where}`)
    assert.ok(g.least > 3 && g.least < 9, `it just touches the tile in every row: ${where}, least ${g.least}`)
    assert.deepEqual(g.buttons, count === 5 ? [-1, -1, -1, -1] : [-1, -1, 1, 1], `buttons: ${where}`)
    await page.context().close()
  }
  // The arc round it slides along the outline, and the maths behind it holds together.
  const page = await table(5, { first: 0 })
  const arc = () => page.$eval('.turnmark.slim .arc', el => el.style.strokeDashoffset)
  const was = await arc(); await page.tap('#middle'); assert.notEqual(await arc(), was)
  const along = await page.evaluate(() => { const hits = Array.from({ length: 720 }, (_, i) => slimHit(i * Math.PI / 360, 25, 100)); return {
    steady: hits.every((h, i) => i === 0 || h.along >= hits[i - 1].along - 1e-9), ends: [0, 180, 360, 540].flatMap(i => [hits[i].along, hits[i].d]),
    outside: hits.every(h => h.d >= 25 - 1e-6 && h.d <= Math.hypot(25, 100)) } })
  assert.ok(along.steady && along.outside); assert.deepEqual(along.ends.map(n => Math.round(n * 1000) / 1000), [0, 100, .25, 25, .5, 100, .75, 25])
  // Round at 4 players; at 5 on request, in the mockup's sheet, with the strip a row again.
  const four = await table(4); assert.ok(Math.abs((await four.locator('#middle').boundingBox()).height - (await four.locator('#middle').boundingBox()).width) < 1)
  await page.tap('#mock'); await page.tap('[data-do=device][data-d=round]')
  const [bar, ys] = [await page.locator('#middle').boundingBox(), await page.$$eval('#strip button', els => els.map(el => Math.round(el.getBoundingClientRect().y + el.getBoundingClientRect().height / 2)))]
  assert.ok(Math.abs(bar.width - bar.height) < 1 && new Set(ys).size === 1)
  await page.tap('#mock'); await page.tap('[data-do=device][data-d=slim]'); assert.ok((await page.locator('#middle').boundingBox()).height > 150)
})
await test('nothing is cut off or covered with 2 to 6 players', async () => {
  for (const count of [2, 3, 4, 5, 6]) for (const size of SIZES) {
    const page = await table(count, size)
    await page.evaluate(() => { example('busy'); turn = 1; setup.first = active = 0; setup.bonus = true; show() }); await page.waitForTimeout(100); await page.picture(`table-${count}-${size.width}x${size.height}`)
    const problems = await page.evaluate(() => {
      const box = el => el.getBoundingClientRect(), found = []
      const meet = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1
      const covers = (b, r) => reach(b, r) < -1
      const strip = [...document.querySelectorAll('#strip button')].map(box)
      for (const b of document.querySelectorAll('#strip button')) if (box(b).left < 0 || box(b).right > innerWidth || box(b).top < 0 || box(b).bottom > innerHeight) found.push('strip button off screen')
      for (const seat of document.querySelectorAll('.seat')) {
        const who = seat.getAttribute('aria-label')
        for (const el of [...seat.querySelectorAll('.name b, .name i, .field, .marks span, .bonus.on, .half span')].filter(e => e.offsetWidth)) if (strip.some(b => covers(b, box(el)))) found.push(`${who}: ${el.className || el.parentElement.className} under strip`)
        for (const el of seat.querySelectorAll('.bonus.on')) for (const other of seat.querySelectorAll('.name b, .half span, .field')) if (meet(box(el), box(other))) found.push(`${who}: bonus on ${other.className || other.parentElement.className}`)
        const parts = { name: seat.querySelector('.name b'), field: seat.querySelector('.field') }
        for (const key of ['have', 'count']) for (const mark of seat.querySelectorAll(`.${key} span`)) if (meet(box(mark), box(parts.field))) found.push(`${who}: mark under field`)
        if (meet(box(parts.name), box(parts.field))) found.push(`${who}: name on field`)
      }
      return found
    })
    assert.deepEqual(problems, [], `${count} players, ${size.width}x${size.height}`)
    await page.field(count - 1)
    assert.deepEqual(await page.$$eval('#pw button, .pw-me', els => els.filter(e => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).map(e => e.textContent.trim())), [])
  }
})
await test('scry and mana stay clear of the big button and the rest of the tile, whoever starts, either direction', async () => {
  for (const size of SIZES) for (const count of [3, 4, 5, 6]) for (const dir of [1, -1]) for (let first = 0; first < count; first++) {
    const page = await table(count, { ...size, first, dir, bonus: true }); await page.waitForTimeout(100)
    const problems = await page.evaluate(() => {
      const box = el => el.getBoundingClientRect(), found = []
      const meet = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1
      const strip = [...document.querySelectorAll('#strip button')].map(box)
      const covers = (b, r) => reach(b, r) < -1
      for (const el of document.querySelectorAll('.bonus.on')) {
        const seat = el.closest('.seat'), who = `${seat.getAttribute('aria-label')} ${el.dataset.bonus}`
        if (strip.some(b => covers(b, box(el)))) found.push(`${who} under strip`)
        for (const other of seat.querySelectorAll('.name b, .half span, .field, .life')) if (meet(box(el), box(other))) found.push(`${who} on ${other.className || other.parentElement.className}`)
      }
      return found
    })
    assert.deepEqual(problems, [], `${count} players, ${size.width}x${size.height}, first ${first}, direction ${dir}`)
    await page.context().close()
  }
})
assert.deepEqual(errors, [])
await browser.close()
console.log('all good')
