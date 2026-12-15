// Simulates a 2-hour game in each look and adds up how long every pixel was lit: node mockups/measure-burn-in.mjs [folder for pictures]
// "Busy" pixels are lit more than half the time. "Hardest" is the light of the most used 1% of pixels, 100 = full white all along.
// The same made-up game every time: a turn takes 2.5 minutes, everyone stays in, one picture per simulated minute.
import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'

const MINUTES = 120, folder = process.argv[2], NAMES = ['Wren', 'Tobin', 'Isolde', 'Caspian', 'Odette', 'Fenn']
const CASES = {
  'approved, white': { query: '', scheme: 'light' }, 'approved, black': { query: '', scheme: 'dark' },
  metal: { query: 'style=metal' },
  amoled: { query: 'style=metal&amoled=1' },
}
const browser = await chromium.launch()
const adder = await browser.newPage()
console.log('players  look                          busy pixels  hardest 1%  average')
for (const count of [4, 5, 6]) for (const [name, { query, scheme = 'dark' }] of Object.entries(CASES)) {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 800 }, colorScheme: scheme })).newPage()
  const address = `${new URL('2-game.html', import.meta.url).href}?${query}`
  await page.goto(address)
  await page.evaluate(game => sessionStorage.setItem('mockup-game', JSON.stringify(game)), { type: 'ffa', life: 40, first: 0, dir: 1, bonus: false, look: 'system', seats: NAMES.slice(0, count).map(name => ({ name, deck: name, commanders: 1 })) })
  await page.reload()
  await page.addStyleTag({ content: '#mock { display:none } *, *::before, *::after { transition:none !important; animation:none !important }' })
  await adder.evaluate(() => { window.light = null; window.busy = null })
  for (let minute = 0; minute < MINUTES; minute++) {
    await page.evaluate(([minute, minutes]) => {
      const turns = Math.floor(minute / 2.5), part = minute / minutes
      while (history.length < turns) nextTurn()
      seats.forEach((s, i) => {
        const step = Math.floor((minute + i * 1.7) / 4) * 4                     // a change every 4 minutes
        s.life = Math.max(3, Math.round(40 - 34 * (step / minutes) ** 1.3 + (step * (i + 3)) % 5))
        s.damage[(i + 1) % count][0] = part > .35 ? Math.floor((part - .35) * 22) : 0
        s.poison = i === 2 && part > .5 ? Math.floor((part - .5) * 12) : 0
      })
      show()
      if (LOOKS.style) { clock = 500 + minute * 60; place() } else drift()
      document.querySelectorAll('.fresh').forEach(el => el.classList.remove('fresh'))
    }, [minute, MINUTES])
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
  console.log(`${count}        ${name.padEnd(28)}  ${String(result.busy).padStart(11)}  ${result.hardest.toFixed(0).padStart(10)}  ${result.average.toFixed(1).padStart(7)}`)
  if (folder) writeFileSync(`${folder}/${count} ${name}.png`, result.picture, 'base64')
  await page.close()
}
await browser.close()
