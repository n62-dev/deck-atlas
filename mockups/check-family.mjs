// Tries the device family mockup in Chromium at phone size: node mockups/check-family.mjs [folder for pictures]
// Measures how far the portals stand from the device on home, counts the table orbs that cover something, and how 3 to 7 type orbs fit, for every option.
import { chromium } from '@playwright/test'

const folder = process.argv[2]
const SIZES = [[360, 640], [390, 844], [412, 915]]
const browser = await chromium.launch()
const errors = []

async function open(width, height, options = {}) {
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: true, colorScheme: 'dark' })).newPage()
  page.on('pageerror', error => errors.push(error.message))
  const query = new URLSearchParams({ still: '1', ...options })
  await page.goto(`${new URL('device-family.html', import.meta.url).href}?${query}`)
  await page.evaluate(() => localStorage.clear())
  return Object.assign(page, { picture: name => folder && page.screenshot({ path: `${folder}/${name}.png` }) })
}

console.log('Home: px between the device and the nearest portal orb, and whether everything is on the screen')
for (const layout of ['now', 'low', 'small']) for (const portal of ['orb', 'merge']) for (const [w, h] of SIZES) {
  const page = await open(w, h, { layout, portal })
  const result = await page.evaluate(() => {
    const device = document.querySelector('#map').getBoundingClientRect(), r = device.width / 2, cx = device.x + r, cy = device.y + r
    const gaps = [...document.querySelectorAll('.portal')].map(p => { const b = p.getBoundingClientRect(); return Math.hypot(b.x + b.width / 2 - cx, b.y + b.height / 2 - cy) - r - b.width / 2 })
    const all = [...document.querySelectorAll('.portal, .tag, #map, #last, h1')].map(el => el.getBoundingClientRect())
    const off = all.some(b => b.left < 0 || b.right > innerWidth || b.top < 0 || b.bottom > innerHeight)
    const tags = [...document.querySelectorAll('.portal .tag')].map(t => t.getBoundingClientRect()), last = document.querySelector('#last').getBoundingClientRect()
    const crowded = tags.some(t => t.bottom > last.top)
    return `${Math.round(device.width)}px device, gap ${Math.round(Math.min(...gaps))}px${off ? ', OFF SCREEN' : ''}${crowded ? ', TOUCHES LAST GAME' : ''}`
  })
  console.log(`  ${layout.padEnd(5)} ${portal.padEnd(5)} ${w}×${h}: ${result}`)
  if (portal === 'orb') await page.picture(`home-${layout}-${w}`)
  await page.context().close()
}

console.log('Table: orbs, the lines that join them and the turn arc that cover a name, life, − or +, or a small field (the arc also an orb)')
for (const [orbs, link] of [['strip', 'spokes'], ['cross', 'spokes'], ['lines', 'spokes'], ['lines', 'groove'], ['lines', 'beads']]) {
  const line = []
  for (const players of ['2', '3', '4', 'hg', '5', '6']) {
    const counts = []
    for (const [w, h] of SIZES) {
      const page = await open(w, h, { orbs, link, players })
      await page.evaluate(() => jump('table'))
      await page.waitForTimeout(80)
      let worst = 0
      for (let turn = 0; turn < 6; turn++) {
        worst = Math.max(worst, await page.evaluate(() => checkCovers()))
        await page.click('#end-turn')
        await page.waitForTimeout(40)
      }
      counts.push(worst)
      if (w === 390) await page.picture(`table-${orbs}-${link}-${players}`)
      await page.context().close()
    }
    line.push(`${players}: ${counts.join('/')}`)
  }
  console.log(`  ${`${orbs} ${link}`.padEnd(12)} ${line.join('  ')}   (360×640/390×844/412×915)`)
}

console.log('Type orbs: how far device and orbs shrink, and anything that touches (orbs, names, seat lights, the window, the screen edge)')
for (const types of ['3', '4', '5', '6', '7']) for (const [w, h] of SIZES) {
  const page = await open(w, h, { types })
  await page.evaluate(() => jump('choosing'))
  const scales = [], faults = new Set()
  for (let turn = 0; turn < await page.evaluate(() => typePage().pages); turn++) {
    if (turn) await page.evaluate(() => turnPage())
    for (const id of await page.evaluate(() => typePage().ids)) {
      await page.evaluate(id => choose({ type: id }), id)
      const { scale, found } = await page.evaluate(() => {
        const scale = +(document.querySelector('#map').style.scale || 1)
        const circle = (el, r) => { const b = el.getBoundingClientRect(); return { el, x: b.x + b.width / 2, y: b.y + b.height / 2, r: r ?? b.width / 2 } }
        const orbs = [...document.querySelectorAll('.typeorb .orb')].map(el => circle(el))
        // A seat light's visible dot, without its border in the background colour.
        const lights = [...document.querySelectorAll('.seat-light.on')].map(el => circle(el, (el.offsetWidth / 2 - 6) * scale))
        const tags = [...document.querySelectorAll('.typeorb .tag')].map(t => ({ b: t.getBoundingClientRect(), own: t.parentElement.querySelector('.orb') }))
        const win = document.querySelector('#window').getBoundingClientRect()
        const reach = (c, b) => Math.hypot(Math.max(b.left - c.x, 0, c.x - b.right), Math.max(b.top - c.y, 0, c.y - b.bottom))
        const found = []
        orbs.forEach((a, i) => orbs.slice(i + 1).forEach(c => Math.hypot(a.x - c.x, a.y - c.y) < a.r + c.r + 4 && found.push('orbs')))
        orbs.forEach(c => lights.some(l => Math.hypot(l.x - c.x, l.y - c.y) < l.r + c.r) && found.push('light'))
        tags.forEach((t, i) => {
          if (orbs.some(c => c.el !== t.own && reach(c, t.b) < c.r)) found.push('name on orb')
          if (tags.slice(i + 1).some(u => t.b.left < u.b.right && u.b.left < t.b.right && t.b.top < u.b.bottom && u.b.top < t.b.bottom)) found.push('names')
        })
        const all = [...orbs.map(c => c.el.getBoundingClientRect()), ...tags.map(t => t.b)]
        if (all.some(b => b.left < 0 || b.right > innerWidth || b.top < 0 || b.bottom > win.top - 4)) found.push('off')
        return { scale, found }
      }, id)
      scales.push(scale)
      found.forEach(f => faults.add(f))
    }
  }
  if (w === 390) await page.picture(`types-${types}`)
  const s = Math.min(...scales)
  console.log(`  ${types} types ${w}×${h}: scale ${s.toFixed(2)}, names ${(15 * s).toFixed(1)}px, ${faults.size ? `TOUCHING: ${[...faults].join(', ')}` : 'nothing touches'}`)
  await page.context().close()
}

console.log('Flows')
for (const [w, h] of SIZES) {
  const page = await open(w, h, { still: '0' })
  await page.tap('.portal[data-go=atlas]')
  await page.waitForTimeout(900)
  const inWay = await page.evaluate(() => document.querySelector('#way .orb') === S.carried && !!S.carried)
  await page.picture(`area-${w}`)
  await page.evaluate(() => document.querySelector('#area').scrollTo(0, 1e6))
  await page.waitForTimeout(100)
  const clear = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#area li')], last = rows.at(-1).getBoundingClientRect(), way = document.querySelector('#way').getBoundingClientRect()
    return way.top - last.bottom
  })
  await page.picture(`area-scrolled-${w}`)
  await page.tap('#way', { position: { x: 48, y: 20 } })
  await page.waitForTimeout(900)
  const back = await page.evaluate(() => !!document.querySelector('.portal[data-go=atlas] .orb') && document.querySelector('#way').hidden)
  await page.tap('#core')
  await page.waitForTimeout(900)
  const fit = await page.evaluate(() => {
    const win = document.querySelector('#window').getBoundingClientRect()
    const things = [...document.querySelectorAll('.typeorb, .typeorb .tag, .seat-light.on')].map(el => el.getBoundingClientRect())
    return { overlap: things.some(b => b.bottom > win.top || b.top < 0 || b.left < 0 || b.right > innerWidth), scale: document.querySelector('#map').style.scale }
  })
  await page.picture(`choosing-${w}`)
  await page.tap('.typeorb[data-type=duel]')
  await page.waitForTimeout(600)
  await page.picture(`choosing-duel-${w}`)
  await page.tap('#to-table')
  await page.waitForTimeout(1400)
  const start = await page.evaluate(() => S.view)
  await page.picture(`start-${w}`)
  console.log(`  ${w}×${h}: portal orb is the way back ${inWay}, last row ${Math.round(clear)}px above the orb, back home ${back}, choosing fits ${!fit.overlap} (scale ${fit.scale}), commit → ${start}`)
  await page.context().close()
}

await browser.close()
if (errors.length) { console.log('Errors:', errors); process.exitCode = 1 }
