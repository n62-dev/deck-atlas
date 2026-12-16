// The same measurement as measure-burn-in.mjs, for the "Spotlight" idea (spotlight.js) next to the normal look and the agreed AMOLED mode:
//   node mockups/measure-spotlight.mjs [folder for pictures] [only looks whose name contains this]
// Spotlight depends on presses, so a made-up game of presses is simulated: a turn takes 2.5 minutes and every press anywhere
// lights the screen for 10 seconds (the worst case: in the real thing a press on the lit tile does not).
// "Busy" pixels are lit more than half the time. "Hardest" is the light of the most used 1% of pixels, 100 = full white all along.
// The same made-up game every time: a turn takes 2.5 minutes, everyone stays in, one picture per simulated minute.
import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'

const MINUTES = 120, folder = process.argv[2], NAMES = ['Wren', 'Tobin', 'Isolde', 'Caspian', 'Odette', 'Fenn']
// Presses per minute: 1 is quiet, 3 is a normal game, 8 is a busy one (lots of damage being counted).
const CASES = {
  'normal': { query: '' }, 'amoled (wander)': { query: 'amoled=1' },
  'spot, full orb, 3/min': { spot: { orb: 'full', device: 'hidden' }, rate: 3 },
  'spot, ring orb, 1/min': { spot: { orb: 'ring', device: 'hidden' }, rate: 1 },
  'spot, ring orb, 3/min': { spot: { orb: 'ring', device: 'hidden' }, rate: 3 },
  'spot, ring orb, 8/min': { spot: { orb: 'ring', device: 'hidden' }, rate: 8 },
  'spot, words orb, 3/min': { spot: { orb: 'words', device: 'hidden' }, rate: 3 },
  'spot, flat orb always, 3/min': { spot: { orb: 'flat', device: 'hidden' }, rate: 3 },
  'spot, ring orb, 5 s wake, 3/min': { spot: { orb: 'ring', device: 'hidden', wake: 5 }, rate: 3 },
  'spot, full orb + device, 3/min': { spot: { orb: 'full', device: 'shown' }, rate: 3 },
}
let seed = 7; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
/** The made-up presses of a whole game: one list per rate, the same for every look. */
const pressesAt = rate => { const times = []; for (let t = 0; t < MINUTES * 60;) { t += -Math.log(random()) * 60 / rate; times.push(t) } return times }
const TURN = 150, WAKE = 10
const browser = await chromium.launch()
const adder = await browser.newPage()
console.log('players  look                            busy pixels  hardest 1%  average')
for (const count of [4, 6]) for (const [name, { query = '', spot, rate }] of Object.entries(CASES)) {
  if (process.argv[3] && !name.includes(process.argv[3])) continue
  const page = await (await browser.newContext({ viewport: { width: 390, height: 800 }, colorScheme: 'dark' })).newPage()
  const address = `${new URL('2-game.html', import.meta.url).href}?${query}`
  await page.goto(address)
  seed = 7; const taps = rate ? pressesAt(rate) : []; let asleepSamples = 0
  await page.evaluate(game => sessionStorage.setItem('mockup-game', JSON.stringify(game)), { type: 'ffa', life: 40, first: 0, dir: 1, bonus: false, look: 'system', seats: NAMES.slice(0, count).map(name => ({ name, deck: name, commanders: 1 })) })
  await page.reload()
  if (spot) { await page.addStyleTag({ path: new URL('spotlight.css', import.meta.url).pathname }); await page.addScriptTag({ path: new URL('spotlight.js', import.meta.url).pathname }); await page.evaluate(spot => { Object.assign(SPOT, { mode: 'spot', wake: 10 }, spot); applyLooks() }, spot) }
  await page.addStyleTag({ content: '#mock { display:none } *, *::before, *::after { transition:none !important; animation:none !important }' })
  await adder.evaluate(() => { window.light = null; window.busy = null })
  for (let minute = 0; minute < MINUTES; minute++) {
    const moment = minute * 60 + random() * 60
    const age = moment - Math.max(Math.floor(moment / TURN) * TURN, ...taps.filter(t => t <= moment))
    await page.evaluate(([minute, minutes, age, turns]) => {
      const part = minute / minutes
      while (history.length < turns) nextTurn()
      seats.forEach((s, i) => {
        const step = Math.floor((minute + i * 1.7) / 4) * 4                     // a change every 4 minutes
        s.life = Math.max(3, Math.round(40 - 34 * (step / minutes) ** 1.3 + (step * (i + 3)) % 5))
        s.damage[(i + 1) % count][0] = part > .35 ? Math.floor((part - .35) * 22) : 0
        s.poison = i === 2 && part > .5 ? Math.floor((part - .5) * 12) : 0
      })
      show()
      clock = 500 + minute * 60; place()
      if (typeof SPOT !== 'undefined') { touched = performance.now() - age * 1000; render() }
      document.querySelectorAll('.fresh').forEach(el => el.classList.remove('fresh'))
    }, [minute, MINUTES, age, Math.floor(moment / TURN)])
    if (spot && age > (spot.wake ?? WAKE)) asleepSamples++
    const picture = (await page.screenshot()).toString('base64')
    await adder.evaluate(async picture => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${picture}`)).blob())
      const context = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d')
      context.drawImage(image, 0, 0)
      const { data } = context.getImageData(0, 0, image.width, image.height)
      light ??= new Float64Array(data.length / 4); busy ??= new Float64Array(data.length / 4)
      for (let p = 0; p < light.length; p++) {
        const [r, g, b] = [data[p * 4], data[p * 4 + 1], data[p * 4 + 2]].map(c => (c / 255) ** 2.2)
        light[p] += (r + g + b) / 3; if (Math.max(r, g, b) > .2) busy[p]++
      }
      window.size = [image.width, image.height]
    }, picture)
  }
  const result = await adder.evaluate(minutes => {
    const sorted = light.slice().sort(), top = sorted.slice(-Math.round(sorted.length / 100)), mean = list => list.reduce((a, b) => a + b, 0) / list.length / minutes * 100
    const [width, height] = size, canvas = Object.assign(document.createElement('canvas'), { width, height }), context = canvas.getContext('2d'), image = context.createImageData(width, height)
    light.forEach((l, p) => { const v = l / minutes; image.data.set([Math.min(1, v * 3) * 255, Math.max(0, Math.min(1, v * 3 - 1)) * 255, Math.max(0, v * 3 - 2) * 255, 255], p * 4) })
    context.putImageData(image, 0, 0)
    return { busy: busy.filter(n => n > minutes / 2).length, hardest: mean(top), average: mean(light), picture: canvas.toDataURL().split(',')[1] }
  }, MINUTES)
  console.log(`${count}        ${name.padEnd(30)}  ${String(result.busy).padStart(11)}  ${result.hardest.toFixed(0).padStart(10)}  ${result.average.toFixed(1).padStart(7)}${spot ? `   asleep ${Math.round(asleepSamples / MINUTES * 100)}%` : ''}`)
  if (folder) writeFileSync(`${folder}/${count} ${name.replaceAll("/", " per ")}.png`, result.picture, 'base64')
  await page.close()
}
await browser.close()
