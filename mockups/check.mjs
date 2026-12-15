// Tries the mockups in Chromium at phone size: node mockups/check.mjs [folder for pictures]
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'

const NAMES = ['Wren', 'Tobin', 'Isolde', 'Caspian', 'Odette', 'Fenn']
const folder = process.argv[2]
const browser = await chromium.launch()
const errors = []
let graveProblems = 0

/** A running game. Tobin always has two commanders. */
async function table(count, { type = count === 2 ? 'duel' : 'ffa', width = 390, height = 800, first = 0, dir = 1, bonus = false } = {}) {
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: true, colorScheme: 'dark' })).newPage()
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(5000)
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
async function test(name, run) { await run(); console.log('ok  ', name) }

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
  for (const count of [2, 3, 4, 5, 6]) for (const size of [{ width: 390, height: 800 }, { width: 360, height: 620 }]) {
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
          const x = s.x + s.width / 2, y = s.y + s.height / 2                 // the buttons are round
          if (Math.hypot(x - Math.min(r.right, Math.max(r.left, x)), y - Math.min(r.bottom, Math.max(r.top, y))) < s.width / 2) found.push(`${part.tagName} under strip`) }
      }
      return found
    })
    await page.picture(`grave-${count}-${size.height}`)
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
await test('turn order at the table: second player, scry and mana once', async () => {
  const page = await table(4, { first: null, bonus: true })
  const bonus = () => page.$$eval('.bonus.on', els => els.map(el => `${el.closest('.seat').dataset.i} ${el.dataset.bonus}`))
  await page.tap('[data-i="0"] .name'); await page.picture('second'); assert.deepEqual(await bonus(), ['2 scry', '3 mana'])
  await page.tap('[data-i="3"] .name'); assert.deepEqual(await bonus(), ['1 mana', '2 scry'])
  await page.tap('#middle'); assert.equal(await page.turnNow(), '1 Caspian')
  await page.tap('#middle'); await page.picture('scry'); await page.tap('#middle'); assert.deepEqual(await bonus(), ['1 mana'])
  await page.tap('.bonus.mana.on'); assert.deepEqual(await bonus(), []); await page.tap('[data-strip=menu]'); await page.press('undo'); assert.deepEqual(await bonus(), ['1 mana'])
})
await test('nothing is cut off or covered with 2 to 6 players', async () => {
  for (const count of [2, 3, 4, 5, 6]) for (const size of [{ width: 390, height: 800 }, { width: 360, height: 620 }]) {
    const page = await table(count, size)
    await page.evaluate(() => { example('busy'); turn = 1; setup.first = active = 0; setup.bonus = true; show() }); await page.waitForTimeout(100); await page.picture(`table-${count}-${size.height}`)
    const problems = await page.evaluate(() => {
      const box = el => el.getBoundingClientRect(), found = []
      const meet = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1
      const covers = (b, r) => { const x = b.x + b.width / 2, y = b.y + b.height / 2                    // the buttons are round
        return Math.hypot(x - Math.min(r.right, Math.max(r.left, x)), y - Math.min(r.bottom, Math.max(r.top, y))) < b.width / 2 - 1 }
      const strip = [...document.querySelectorAll('#strip button')].map(box)
      for (const b of document.querySelectorAll('#strip button')) if (box(b).left < 0 || box(b).right > innerWidth || box(b).top < 0 || box(b).bottom > innerHeight) found.push('strip button off screen')
      for (const seat of document.querySelectorAll('.seat')) {
        const who = seat.getAttribute('aria-label')
        for (const el of seat.querySelectorAll('.name.active, .name b, .field, .marks span, .bonus.on, .half span')) if (strip.some(b => covers(b, box(el)))) found.push(`${who}: ${el.className || el.parentElement.className} under strip`)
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
  for (const size of [{ width: 390, height: 800 }, { width: 360, height: 620 }]) for (const count of [3, 4, 5, 6]) for (const dir of [1, -1]) for (let first = 0; first < count; first++) {
    const page = await table(count, { ...size, first, dir, bonus: true }); await page.waitForTimeout(100)
    const problems = await page.evaluate(() => {
      const box = el => el.getBoundingClientRect(), found = []
      const meet = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1
      const strip = [...document.querySelectorAll('#strip button')].map(box)
      const covers = (b, r) => { const x = b.x + b.width / 2, y = b.y + b.height / 2
        return Math.hypot(x - Math.min(r.right, Math.max(r.left, x)), y - Math.min(r.bottom, Math.max(r.top, y))) < b.width / 2 - 1 }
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
