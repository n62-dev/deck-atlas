// Tries the new looks and the AMOLED mode in Chromium: node mockups/check-looks.mjs
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const NAMES = ['Wren', 'Tobin', 'Isolde', 'Caspian', 'Odette', 'Fenn'], browser = await chromium.launch(), errors = []
async function table(count, query, size = { width: 390, height: 800 }) {
  const page = await (await browser.newContext({ viewport: size, hasTouch: true, colorScheme: 'dark' })).newPage()
  page.on('pageerror', error => errors.push(error.message)); page.setDefaultTimeout(4000)
  await page.goto(`${new URL('2-game.html', import.meta.url).href}?${query}`)
  await page.evaluate(game => sessionStorage.setItem('mockup-game', JSON.stringify(game)), { type: count === 2 ? 'duel' : 'ffa', life: 40, first: 0, dir: 1, bonus: true, look: 'system', seats: NAMES.slice(0, count).map((name, i) => ({ name, deck: name, commanders: i === 1 ? 2 : 1 })) })
  await page.reload(); await page.addStyleTag({ content: '* { transition:none !important; animation:none !important }' })
  return page
}
let problems = new Map()
for (const look of ['', 'amoled=1']) for (const count of [2, 3, 4, 5, 6]) for (const size of [{ width: 390, height: 800 }, { width: 360, height: 620 }]) for (const busy of [false, true]) {
  const page = await table(count, look, size)
  const found = await page.evaluate(busy => {
    if (busy) example('busy'); else seats.forEach((s, i) => { s.life = 38 - i; s.poison = 3; s.damage[(i + 1) % count][0] = 12 })
    show()
    const found = {}, note = what => { found[what] = (found[what] ?? 0) + 1 }
    const meet = (a, b) => a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2
    const box = el => el.getBoundingClientRect()
    for (let t = 0; t < 7200; t += 60) {
      place(t)
      for (const el of document.querySelectorAll('.seat')) {
        const life = box(el.querySelector('.life')), seat = box(el)
        if (life.left < seat.left || life.right > seat.right || life.top < seat.top || life.bottom > seat.bottom) note('life leaves its tile')
        for (const part of ['.name b', '.field', '.marks span', '.bonus.on', ...(LOOKS.amoled ? [] : ['.half span'])]) for (const other of el.querySelectorAll(part)) if (meet(life, box(other))) note(`life on ${part}`)
        if (meet(box(el.querySelector('.name b')), box(el.querySelector('.field')))) note('name on field')
        for (const button of document.querySelectorAll(LOOKS.amoled ? '#middle' : '#strip button')) for (const part of ['.life', '.name b', '.field']) if (meet(box(button), box(el.querySelector(part)))) note(`${part} under ${button.id || 'strip'}`)
      }
    }
    return found
  }, busy)
  for (const [what, times] of Object.entries(found)) { const key = `${look.includes('amoled') ? 'amoled' : 'normal'}: ${what}`; problems.set(key, [...(problems.get(key) ?? []), `${count}/${size.height}${busy ? ' busy' : ''} ×${times}`]) }
  await page.context().close()
}
for (const [what, where] of problems) console.log('PROBLEM', what, where.join(', '))

const page = await table(6, 'amoled=1')
const life = i => page.textContent(`[data-i="${i}"] .life`).then(Number)
const at = async (i, plus) => { const r = await page.locator(`[data-i="${i}"] .half.${plus ? 'plus' : 'minus'}`).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2] }
await page.evaluate(() => { clock = 0; for (const s of seats) s.life = 40; show() })
await page.touchscreen.tap(...await at(4, true)); assert.equal(await life(4), 41)
assert.ok(await page.$eval('[data-i="4"]', el => el.classList.contains('awake')))
await page.touchscreen.tap(...await at(4, false)); await page.touchscreen.tap(...await at(4, false)); assert.equal(await life(4), 39)
await page.tap('#middle'); assert.equal(await page.textContent('.name.active b'), 'Tobin')
assert.ok(await page.$eval('#strip', el => el.classList.contains('awake'))); await page.evaluate(() => $('#strip').classList.remove('awake'))
await page.tap('[data-strip=menu]'); assert.ok(await page.$eval('#pw-shade', el => el.hidden)); await page.tap('[data-strip=menu]'); assert.ok(!await page.$eval('#pw-shade', el => el.hidden))
await page.tap('#pw [data-pw=close]'); await page.tap('[data-i="2"] .field'); assert.ok(await page.isVisible('#pw'))
console.log('ok   AMOLED mode: taps, ending a turn, the folded strip, the player window')
assert.deepEqual(errors, []); await browser.close()
if (problems.size) process.exitCode = 1; else console.log('ok   nothing overlaps while it wanders, 2 to 6 players')
