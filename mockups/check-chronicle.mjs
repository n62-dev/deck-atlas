// Tries the Chronicle mockup in Chromium at phone size and on a computer: node mockups/check-chronicle.mjs [folder for pictures]
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'

const folder = process.argv[2]
const browser = await chromium.launch()
const errors = []

async function open({ group = 'normal', width = 390, height = 800 } = {}) {
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: width < 900, colorScheme: 'dark' })).newPage()
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => message.type() === 'error' && errors.push(message.text()))
  page.setDefaultTimeout(5000)
  await page.goto(`${new URL('3-atlas.html', import.meta.url).href}?asked=1&home=tabs&group=${group}`)
  await page.click('#tabs [data-go=chronicle]')
  await page.addStyleTag({ content: '* { transition:none !important; animation:none !important }' })
  return Object.assign(page, {
    picture: async name => { if (folder) await page.screenshot({ path: `${folder}/${name}.png`, fullPage: false }) },
    noOverflow: async what => assert.deepEqual(await page.evaluate(() => {
      const wide = document.documentElement.clientWidth, top = [...document.querySelectorAll('.sub')].at(-1) ?? document.querySelector('#chronicle')
      return [document.documentElement.scrollWidth > wide, ...[...top.querySelectorAll('*')].filter(el => !el.closest('.chips') && el.getBoundingClientRect().right > wide + 1 && getComputedStyle(el).display !== 'none').map(el => el.className || el.tagName)]
    }), [false], `${what}: sticks out sideways`),
    rows: async selector => page.locator(`#chronicle ${selector}`).evaluateAll(rows => rows.map(r => [...r.children].map(c => c.innerText.trim().replace(/\s+/g, ' ')).filter(Boolean).join(' | '))),
  })
}
async function test(name, run) { await run(); console.log('ok  ', name) }

await test('players: win rate at a table of 4 with the record, at the same percentage fewer games first, a guest below the line', async () => {
  const page = await open()
  assert.deepEqual(await page.rows('.ranks:not(.few) .rank'), [
    '1 | Fenn | 34% | 12 of 32', '2 | Isolde | 27% | 10 of 31', '3 | Tobin | 22% | 6 of 22', '4 | Odette | 22% | 6 of 24', '5 | Caspian | 21% | 7 of 29', '6 | Wren you | 21% | 7 of 30'])
  assert.deepEqual(await page.rows('.ranks.few .rank'), ['Juno | 1 of 3'])
  assert.equal(await page.locator('.rank.me').count(), 1)
  assert.match(await page.locator('.luck').textContent(), /one evening can swap places/)
  await page.picture('chronicle-players'); await page.noOverflow('players')
})
await test('players: one table size gives the plain win rate', async () => {
  const page = await open()
  await page.tap('[data-sides="3"]')
  assert.match(await page.locator('.rank-head').textContent(), /tables of 3/)
  for (const row of await page.rows('.ranks:not(.few) .rank')) {
    const [, pct, wins, games] = row.match(/(\d+)% \| (\d+) of (\d+)/)
    assert.equal(Number(pct), Math.round(wins / games * 100), row)
  }
  await page.picture('chronicle-players-table-3')
})
await test('the number explained, with your own games', async () => {
  const page = await open()
  await page.tap('[data-explain]')
  const text = await page.locator('.sub .explain').textContent()
  assert.match(text, /You won 7 of 30 games/); assert.match(text, /= 7 wins/); assert.match(text, /your number is 21%/)
  await page.picture('chronicle-explain'); await page.noOverflow('explanation')
})
await test('decks: only games with their owner, fewer than 5 below the line, a tap opens the deck page', async () => {
  const page = await open()
  await page.tap('[data-view=decks]')
  assert.ok(await page.locator('.ranks:not(.few) .rank').count() >= 10)
  assert.ok(await page.locator('.ranks.few .rank').count() >= 2)
  assert.equal(await page.locator('.ranks:not(.few) .rank.me').count() + await page.locator('.ranks.few .rank.me').count(), 3)   // Wren's three decks
  await page.picture('chronicle-decks'); await page.noOverflow('decks')
  await page.locator('.rank[data-deck]').first().tap()
  assert.match(await page.locator('.sub h3').first().textContent(), /Style/)
})
await test('player page: total and place, table sizes, own and borrowed decks, against', async () => {
  const page = await open()
  await page.tap('.rank[data-player=p1]')
  const sub = page.locator('.sub')
  assert.match(await sub.locator('.total').textContent(), /21%.*7 of 30.*6th/s)
  assert.deepEqual(await sub.locator('h3').allTextContents(), ['Table size', 'Own decks', 'Borrowed decks', 'Against'])
  assert.equal(await sub.locator('.vs.head span').nth(2).textContent(), 'Wren')
  await page.picture('chronicle-player'); await page.noOverflow('player page')
  await sub.locator('.vs[data-player=p7]').tap()
  assert.match(await page.locator('.sub').last().locator('.total').textContent(), /1 of 3.*needs 5 games/s)
  await page.picture('chronicle-player-guest')
})
await test('games: one line per night, a night runs until 6 in the morning, a tap shows its games and a game', async () => {
  const page = await open()
  await page.tap('[data-view=games]')
  assert.equal(await page.locator('.night').count(), 21)          // Juno's game at 00:20 belongs to Friday
  const first = await page.rows('.night-head')
  assert.match(first[0], /^Fri 11 Dec \d games/)
  await page.picture('chronicle-games')
  await page.locator('.night-head').first().tap()
  assert.equal(await page.locator('.night.open .game').count(), 4)        // two at 20:xx, Two-Headed Giant at 21:45, and Juno's at 00:20
  assert.match(await page.locator('.night.open .game').nth(2).textContent(), /2 vs 2/)
  assert.match(await page.locator('.night.open .game').last().textContent(), /Juno won/)
  await page.picture('chronicle-night'); await page.noOverflow('games')
  await page.locator('.night.open .game').first().tap()
  const sub = page.locator('.sub')
  assert.match(await sub.locator('.meta').textContent(), /players · \d+ turns · \d\d:\d\d to \d\d:\d\d/)
  assert.match(await sub.locator('.seat-row').first().locator('i').textContent(), /1st|=/)
  await page.picture('chronicle-game'); await page.noOverflow('game page')
  await sub.locator('[data-change=note]').tap(); await sub.locator('#g-note').fill('Three of us had lethal.'); await sub.locator('[data-keep=note]').tap()
  assert.equal(await sub.locator('[data-part=note] .text').textContent(), 'Three of us had lethal.')
})
await test('games: one from the old page has no turns or places, a Two-Headed Giant has teammates sharing a place', async () => {
  const page = await open()
  await page.tap('[data-view=games]')
  await page.locator('.night-head').last().tap()
  await page.locator('.night.open .game').first().tap()
  assert.match(await page.locator('.sub .meta').textContent(), /^Free-for-all · \d players$/)
  assert.equal(await page.locator('.sub h3').first().textContent(), 'Players')
  await page.picture('chronicle-game-old-page')
  await page.goBack()
  await page.locator('.night-head').first().tap()
  await page.locator('.night.open .game', { hasText: '2 vs 2' }).tap()
  assert.deepEqual(await page.locator('.sub .seat-row > i').allTextContents(), ['1st', '1st', '2nd', '2nd'])
  await page.picture('chronicle-game-2hg')
})
await test('many games: two years give a year filter, nobody overflows', async () => {
  const page = await open({ group: 'many' })
  assert.equal(await page.locator('[data-year]').count(), 3)
  const rows = (await page.rows('.ranks:not(.few) .rank')).map(r => r.match(/^(\d+) \| .* \| (\d+)% \| \d+ of (\d+)$/).slice(1).map(Number))
  rows.forEach(([place, pct, games], i) => {
    const [p, q, g] = rows[i - 1] ?? [0, 101, 0]
    assert.ok(pct < q || pct === q && games >= g, `order at row ${i + 1}`)
    assert.equal(place, pct === q && games === g ? p : i + 1, `place at row ${i + 1}`)
  })
  await page.picture('chronicle-many'); await page.noOverflow('many')
  await page.tap('[data-year="2025"]')
  await page.tap('[data-view=games]'); assert.equal(await page.locator('.nights h3').count(), 2)
})
await test('empty group and long names', async () => {
  const empty = await open({ group: 'empty' })
  assert.match(await empty.locator('#chronicle .empty').textContent(), /No games yet/)
  await empty.picture('chronicle-empty')
  const long = await open({ group: 'long', width: 360 })
  await long.noOverflow('long names')
  await long.tap('.rank[data-player=p2]'); await long.noOverflow('long player page'); await long.picture('chronicle-long-player')
})
await test('on a computer', async () => {
  const page = await open({ width: 1280, height: 860 })
  await page.picture('chronicle-computer'); await page.noOverflow('computer')
})

await browser.close()
if (errors.length) { console.error(errors); process.exit(1) }
console.log('No errors in the console')
