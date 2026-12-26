// Burn-in in the real app, measured the same way as mockups/measure-burn-in.mjs. CI doesn't run it.
//   npm run build && node tools/measure-burn-in.mjs [folder for pictures]
// Simulates a 2-hour game on the table with AMOLED mode off and on, and adds up how long every pixel was lit. "Busy" pixels are lit more than
// half the time; "hardest" is the light of the most used 1% of pixels, 100 = full white all along. The same made-up game every time: a turn
// takes 2.5 minutes, everyone stays in, one picture per simulated minute. Each minute the game is written as the app keeps it and the page is
// loaded at that minute's time, so what wanders stands where two hours of wandering would have put it.
import { chromium } from '@playwright/test'
import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const MINUTES = 120, folder = process.argv[2], PORT = 4176, ADDRESS = `http://127.0.0.1:${PORT}/`
const START = new Date('2026-12-18T20:00:00').getTime()

const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: new URL('..', import.meta.url), stdio: 'ignore' })
for (let tries = 0; ; tries++) {
  try { await fetch(ADDRESS); break } catch { if (tries > 100) throw new Error('vite preview did not start; was the app built?') }
  await new Promise(resolve => setTimeout(resolve, 100))
}

/**
 * The game at `minute`, as the app keeps it: life, commander damage and poison as in the mockup's game.
 * @param {number} count
 * @param {number} minute
 */
function gameAt(count, minute) {
  /** @type {Record<string, unknown>[]} */
  const timeline = [{ kind: 'first', seat: 0, direction: 'clockwise' }, { kind: 'first', seat: 0, direction: 'clockwise' }]
  const part = minute / MINUTES
  for (let turn = 0; turn < Math.floor(minute / 2.5); turn++) timeline.push({ kind: 'next-turn' })
  for (let i = 0; i < count; i++) {
    const step = Math.floor((minute + i * 1.7) / 4) * 4                     // a change every 4 minutes
    const life = Math.max(3, Math.round(40 - 34 * (step / MINUTES) ** 1.3 + (step * (i + 3)) % 5))
    const damage = part > .35 ? Math.floor((part - .35) * 22) : 0
    const poison = i === 2 && part > .5 ? Math.floor((part - .5) * 12) : 0
    if (damage) timeline.push({ kind: 'commander-damage', seat: i, from: (i + 1) % count, commander: 0, delta: damage })
    if (poison) timeline.push({ kind: 'poison', seat: i, delta: poison })
    if (life !== 40 - damage) timeline.push({ kind: 'life', seat: i, delta: life - (40 - damage) })
  }
  return {
    version: 3, setup: { startingLife: 40, commanders: Array(count).fill(1) }, planechase: false, startedAt: START, ending: null,
    seats: Array.from({ length: count }, (_, i) => ({ player: `players/p${i}`, deck: `decks/d${i}` })),
    timeline: timeline.map((entry, at) => ({ at: START + at, ...entry })),
  }
}

/** What the adding page keeps between pictures. @typedef {{ light: Float64Array, busy: Float64Array, size: [number, number] }} Sums */
const browser = await chromium.launch()
const adder = await browser.newPage()
console.log('players  look                 busy pixels  hardest 1%  average')
for (const count of [4, 6]) for (const oled of [false, true]) {
  const context = await browser.newContext({ viewport: { width: 390, height: 800 }, colorScheme: 'dark', serviceWorkers: 'block' })
  const page = await context.newPage()
  await page.clock.install({ time: START })
  await page.goto(ADDRESS)
  await adder.evaluate(() => { Object.assign(window, { sums: null }) })
  for (let minute = 0; minute < MINUTES; minute++) {
    await page.evaluate(([game, oled]) => {
      localStorage.setItem('deck-atlas-running-game', JSON.stringify(game))
      localStorage.setItem('deck-atlas-preferences', JSON.stringify({ oled }))
    }, [gameAt(count, minute), oled])
    await page.clock.setFixedTime(START + 500_000 + minute * 60_000)
    await page.reload()
    await page.getByRole('toolbar', { name: 'Game controls' }).waitFor()
    await page.addStyleTag({ content: '*, *::before, *::after { transition:none !important }' })
    await page.waitForTimeout(100)
    const picture = (await page.screenshot()).toString('base64')
    await adder.evaluate(async picture => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${picture}`)).blob())
      const context = /** @type {CanvasRenderingContext2D} */ (Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d'))
      context.drawImage(image, 0, 0)
      const { data } = context.getImageData(0, 0, image.width, image.height)
      const page = /** @type {{ sums: Sums | null }} */ (/** @type {unknown} */ (window))
      const { light, busy } = page.sums ??= { light: new Float64Array(data.length / 4), busy: new Float64Array(data.length / 4), size: [image.width, image.height] }
      for (let p = 0; p < light.length; p++) {
        const [r, g, b] = [data[p * 4], data[p * 4 + 1], data[p * 4 + 2]].map(c => (c / 255) ** 2.2)
        light[p] += (r + g + b) / 3; if (Math.max(r, g, b) > .2) busy[p]++
      }
    }, picture)
  }
  const result = await adder.evaluate(minutes => {
    const { light, busy, size } = /** @type {{ sums: Sums }} */ (/** @type {unknown} */ (window)).sums
    const sorted = light.slice().sort(), top = sorted.slice(-Math.round(sorted.length / 100)), mean = (/** @type {Float64Array} */ list) => list.reduce((a, b) => a + b, 0) / list.length / minutes * 100
    const [width, height] = size, canvas = Object.assign(document.createElement('canvas'), { width, height })
    const context = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d')), image = context.createImageData(width, height)
    light.forEach((l, p) => { const v = l / minutes; image.data.set([Math.min(1, v * 3) * 255, Math.max(0, Math.min(1, v * 3 - 1)) * 255, Math.max(0, v * 3 - 2) * 255, 255], p * 4) })
    context.putImageData(image, 0, 0)
    return { busy: busy.filter(n => n > minutes / 2).length, hardest: mean(top), average: mean(light), picture: canvas.toDataURL().split(',')[1] }
  }, MINUTES)
  const look = oled ? 'AMOLED mode' : 'AMOLED mode off'
  console.log(`${count}        ${look.padEnd(19)}  ${String(result.busy).padStart(11)}  ${result.hardest.toFixed(0).padStart(10)}  ${result.average.toFixed(1).padStart(7)}`)
  if (folder) writeFileSync(`${folder}/${count} ${look}.png`, result.picture, 'base64')
  await context.close()
}
await browser.close()
server.kill()
