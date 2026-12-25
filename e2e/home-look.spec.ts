import { expect, type Page } from '@playwright/test'
import { resize } from './fit.js'
import { expectNoPageOverflow, openStart, settled } from './helpers.js'
import { test } from './phones.js'

/* Home's look from Norman's picks (et-22): sockets where the orbs rest, the orbits behind the device, the title's font and the credits
   behind ten taps on it; the seat lights in their sockets and the rings while choosing (et-50). The layout (L2), the fan's order and the
   seat lights' colour are checked in home.spec.ts. */

// With motion, as in home.spec.ts: the sockets stay while orbs move, the orbits turn.
test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'no-preference' } })

const title = (page: Page) => page.getByRole('heading', { name: 'Deck Atlas' })
const wayBack = (page: Page) => page.getByRole('button', { name: /^Back to the atlas/ })
const credits = (page: Page) => page.getByRole('dialog', { name: 'Credits' })
const battlefield = (page: Page) => page.getByRole('button', { name: 'Battlefield', exact: true })

/** The middle of every socket round the device and of every orb resting on the ring (the portals, or the type orbs while choosing). */
function places(page: Page) {
  return page.evaluate(() => {
    const middle = (element: Element) => {
      const r = element.getBoundingClientRect()
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
    }
    const choosing = document.querySelector('.home.choosing') !== null
    return {
      sockets: [...document.querySelectorAll('.home .socket')].map(middle),
      orbs: [...document.querySelectorAll(choosing ? '.home .typeorb .orb' : '.home .portal .orb')].map(middle),
    }
  })
}

/** Each orb sits on a socket of its own, and there is no other socket. */
async function expectOrbsOnSockets(page: Page, label: string) {
  await settled(page)
  const { sockets, orbs } = await places(page)
  expect(sockets, label).toHaveLength(orbs.length)
  for (const orb of orbs) expect(Math.min(...sockets.map(socket => Math.hypot(socket.x - orb.x, socket.y - orb.y))), label).toBeLessThan(1.5)
}

test('each orb on the ring sits on a socket; while choosing, the shared sockets stay and the others move to the type orbs by fading', async ({ page }) => {
  await openStart(page, 4)
  await wayBack(page).click()
  await expectOrbsOnSockets(page, 'at rest')
  // Standing, the three portals are at 0° and ±120°, the six type orbs at ±24°, ±72° and ±120°: the lower two sockets stay, the others fade in.
  await page.locator('.home .beam').evaluateAll(beams => beams.forEach(beam => beam.setAttribute('data-was', '')))
  await page.getByRole('button', { name: 'Battlefield', exact: true }).click()
  await expectOrbsOnSockets(page, 'choosing')
  expect(await page.locator('.home .beam').evaluateAll(beams => beams.map(beam => [beam.hasAttribute('data-was'), getComputedStyle(beam).opacity])).then(beams => beams.sort())).toEqual([
    [false, '1'],
    [false, '1'],
    [false, '1'],
    [false, '1'],
    [true, '1'],
    [true, '1'],
  ])
  // Decoration: nothing there takes a tap.
  expect(await page.locator('.home .beam, .home .socket, .home .orbits').evaluateAll(all => all.every(each => getComputedStyle(each).pointerEvents === 'none'))).toBe(true)

  // Sideways the portals stand at ±100°, the type orbs at ±120°: the sockets follow them.
  await wayBack(page).click()
  await resize(page, { width: 915, height: 412 })
  await expectOrbsOnSockets(page, 'sideways at rest')
  await page.getByRole('button', { name: 'Battlefield', exact: true }).click()
  await expectOrbsOnSockets(page, 'sideways, choosing')
  await wayBack(page).click()
  await expectOrbsOnSockets(page, 'sideways, back at rest')
})

test('the way back has its socket under it on an area', async ({ page }) => {
  await openStart(page, 3)
  await wayBack(page).click()
  await page.getByRole('button', { name: 'Atlas', exact: true }).click()
  await expect(wayBack(page)).toHaveClass(/resting/)
  await settled(page)
  const [socket, orb] = await Promise.all([page.locator('.socket').boundingBox(), wayBack(page).boundingBox()])
  expect(Math.abs(socket!.x + socket!.width / 2 - (orb!.x + orb!.width / 2))).toBeLessThan(1)
  expect(Math.abs(socket!.y + socket!.height / 2 - (orb!.y + orb!.height / 2))).toBeLessThan(1)
})

test('the background: three orbits turning in 10, 14 and 18 minutes; still with Reduce motion; paused and dimmer with burn-in protection', async ({ page }) => {
  await page.goto('/')
  const orbits = page.locator('.home .orbits svg')
  const state = () =>
    orbits.evaluateAll(all =>
      all.map(svg => ({
        turning: svg.getAnimations().map(animation => `${animation.playState} ${animation.effect!.getComputedTiming().duration}`),
        stroke: getComputedStyle(svg).stroke,
      }))
    )
  const line = 'rgba(127, 208, 240, 0.14)'
  // The orbits, Reduce motion (set as an attribute when the media query changes) and the preference all arrive a moment later: poll.
  await expect.poll(state).toEqual([
    { turning: ['running 600000'], stroke: line },
    { turning: ['running 840000'], stroke: line },
    { turning: ['running 1080000'], stroke: line },
  ])
  // They reach past the screen's edges, which cut them; the page doesn't grow.
  await expectNoPageOverflow(page)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(async () => (await state()).map(orbit => orbit.turning)).toEqual([[], [], []])

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.evaluate(() => localStorage.setItem('deck-atlas-preferences', JSON.stringify({ oled: true })))
  await page.reload()
  const dim = 'rgba(127, 208, 240, 0.08)'
  await expect.poll(state).toEqual([
    { turning: ['paused 600000'], stroke: dim },
    { turning: ['paused 840000'], stroke: dim },
    { turning: ['paused 1080000'], stroke: dim },
  ])
  expect(await page.locator('.home').evaluate(home => getComputedStyle(home).backgroundColor)).toBe('rgb(0, 0, 0)')
})

test('the rings turn by the clock: where they stand doesn\'t start over on a reload, back home, or when the phone wakes (et-33)', async ({ page }) => {
  await page.goto('/')
  /** How far each ring that turns for ever (the device's, the orbits, the portals' orbs) is from where the clock says, in ms. */
  const offClock = () => page.evaluate(() => [...document.querySelectorAll('.home :is(.device .outer, .orbits svg, .portal .turn)')].flatMap(ring =>
    ring.getAnimations().map(animation => {
      const { duration } = animation.effect!.getComputedTiming()
      const off = Math.abs(Number(animation.currentTime) - (Date.now() % Number(duration)))
      return Math.min(off, Number(duration) - off)
    })
  ))
  const onClock = async (label: string) => {
    await expect.poll(async () => (await offClock()).length, label).toBe(1 + 3 + 3)
    expect(Math.max(...(await offClock())), label).toBeLessThan(500)
  }
  await onClock('at the start')
  await page.reload()
  await onClock('after a reload')
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await wayBack(page).click()
  await onClock('back home')
  // A sleeping phone may hold the page's time: when it shows the page again, the rings go back to the clock.
  await page.evaluate(() => {
    for (const ring of document.querySelectorAll('.home :is(.device .outer, .orbits svg, .portal .turn)')) for (const animation of ring.getAnimations()) animation.currentTime = 0
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await onClock('after waking')
})

test('"Deck Atlas" is in STIX Two Math, from the app itself', async ({ page }) => {
  const outside: string[] = []
  page.on('request', request => !request.url().startsWith('http://127.0.0.1') && outside.push(request.url()))
  await page.goto('/')
  await expect(title(page)).toBeVisible()
  expect(await page.evaluate(() => document.fonts.ready.then(() => document.fonts.check('28px "STIX Two Math"')))).toBe(true)
  expect(await title(page).evaluate(h1 => getComputedStyle(h1).fontFamily)).toMatch(/^"?STIX Two Math\b/)
  expect(outside).toEqual([])
})

test('ten taps on "Deck Atlas" roll the credits; Back, a tap after the first second or the end closes them; with Reduce motion they stand still', async ({ page, browserName }) => {
  await page.goto('/')
  const tap = async (times: number) => {
    for (let i = 0; i < times; i++) await title(page).click()
  }
  await tap(9)
  await expect(credits(page)).toBeHidden()
  await tap(1)
  await expect(credits(page)).toBeVisible()
  for (const name of ['forty-life', 'Scryfall', 'qr', 'STIX Two Math']) await expect(credits(page)).toContainText(name)
  await expect(credits(page)).not.toContainText('Fan Content')
  expect(await page.locator('.film').evaluate(film => film.getAnimations().map(animation => animation.playState))).toEqual(['running'])

  // Back: in Chromium the close request that Android's back button is (as in back-button.spec.ts), elsewhere the history's.
  if (browserName === 'chromium') await page.keyboard.press('Escape')
  else await page.goBack()
  await expect(credits(page)).toBeHidden()
  await expect(title(page)).toBeVisible()

  // The count starts again: ten more taps. An eleventh right after keeps them (a fast tapper often taps once too often); a tap a second
  // later closes them.
  await tap(10)
  await credits(page).click()
  await page.waitForTimeout(300)
  await expect(credits(page)).toBeVisible()
  await page.waitForTimeout(800)
  await credits(page).click()
  await expect(credits(page)).toBeHidden()
  await expect(title(page)).toBeVisible()

  // At the end of the roll they close by themselves.
  await tap(10)
  await page.locator('.film').evaluate(film => film.getAnimations()[0].finish())
  await expect(credits(page)).toBeHidden()

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await tap(10)
  await expect(credits(page)).toBeVisible()
  expect(await page.locator('.film').evaluate(film => film.getAnimations())).toEqual([])
  await expect(credits(page).getByText('STIX Two Math')).toBeInViewport()
})

test('the seat lights ride in six sockets on the hexagon\'s corners and only fade; while choosing the inner section glows and the inner ring turns against the outer (et-50)', async ({ page }) => {
  await openStart(page, 4)
  await wayBack(page).click()
  const lit = () => page.locator('.home .seat-light').evaluateAll(all => all.flatMap((light, socket) => (light.classList.contains('on') ? [socket] : [])))
  /** How far the rings have turned by their spins (`rotate`; the clock's own turn is their `transform`), in degrees. */
  const spun = () => page.locator('.home .device .outer').evaluate(outer => parseFloat(getComputedStyle(outer).rotate) || 0)
  /** How far the inner ring stands turned against the outer one (its turn and its bend), in degrees. */
  const against = () =>
    page.locator('.home .device .inner').evaluate(inner =>
      [inner, inner.firstElementChild!].reduce((sum, element) => {
        const matrix = new DOMMatrix(getComputedStyle(element).transform)
        return sum + (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI
      }, 0)
    )
  const turnedFor = async (ms: number) => {
    const from = await against()
    await page.waitForTimeout(ms)
    return ((((await against()) - from) % 360) + 540) % 360 - 180
  }
  const glows = () => page.evaluate(() => [getComputedStyle(document.querySelector('.home .device .glow')!).opacity, getComputedStyle(document.querySelector('.home .core')!, '::after').opacity])

  // At rest: six empty sockets on the hexagon's corners, 60° apart in the ring that turns; the inner ring turns with it; no glow.
  await expect(page.locator('.home .seat-socket')).toHaveCount(6)
  expect(await lit()).toEqual([])
  expect(await page.locator('.home .seat-socket').evaluateAll(all => all.map(socket => socket.parentElement!.classList.contains('outer') && getComputedStyle(socket).getPropertyValue('--a')))).toEqual(['0deg', '60deg', '120deg', '180deg', '240deg', '300deg'])
  expect(await page.locator('.home .seat-light').evaluateAll(all => all.map(light => getComputedStyle(light).transitionProperty))).toEqual(Array(6).fill('opacity'))
  expect(await turnedFor(500)).toBe(0)
  expect(await glows()).toEqual(['0', '0'])

  // Choosing: 4 players a wide rectangle, top and bottom open. The rings turn on by 0.8 of a third and stay there.
  await battlefield(page).click()
  await expect.poll(lit).toEqual([1, 2, 4, 5])
  await settled(page)
  expect(await spun()).toBeCloseTo(-96, 0)
  await expect.poll(glows).toEqual(['1', '1'])
  // The inner ring turns the other way, 3 times as fast as the outer: 4 times its pace against it, 18° a second. By the compositor.
  const second = await turnedFor(1000)
  expect(second).toBeGreaterThan(15)
  expect(second).toBeLessThan(21)

  const count = (n: number) => page.getByRole('group', { name: 'Number of players' }).getByRole('button', { name: String(n), exact: true })
  for (const [n, sockets] of [[6, [0, 1, 2, 3, 4, 5]], [5, [0, 1, 2, 4, 5]], [3, [0, 2, 4]], [2, [0, 3]]] as const) {
    await count(n).click()
    await expect.poll(lit, `${n} players`).toEqual(sockets)
  }

  // The chosen type orb (1.32 times) leaves room for a light passing under it.
  await page.getByRole('button', { name: /^Free-for-all/ }).click()
  await count(4).click()
  await settled(page)
  const room = await page.evaluate(() => {
    const map = document.querySelector<HTMLElement>('.home .map')!
    const scale = map.getBoundingClientRect().width / map.offsetWidth
    const middle = (r: DOMRect) => [r.x + r.width / 2, r.y + r.height / 2]
    const [x, y] = middle(map.getBoundingClientRect())
    const far = (element: Element) => Math.hypot(middle(element.getBoundingClientRect())[0] - x, middle(element.getBoundingClientRect())[1] - y)
    const orb = document.querySelector('.home .typeorb.chosen .orb')!
    const socket = document.querySelector<HTMLElement>('.home .seat-socket')!
    return far(orb) - orb.getBoundingClientRect().width / 2 - (far(socket) + (socket.offsetWidth / 2) * scale)
  })
  expect(room).toBeGreaterThan(0)

  // Closed: the lights go out, the glow fades and the inner ring turns with the outer one again.
  await wayBack(page).click()
  await expect.poll(lit).toEqual([])
  await expect.poll(glows).toEqual(['0', '0'])
  await page.waitForTimeout(800)
  expect(await turnedFor(500)).toBe(0)
})

test('with Reduce motion the rings stand still while choosing; the lights and the glow are only there', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openStart(page, 4)
  await wayBack(page).click()
  await battlefield(page).click()
  await expect.poll(() => page.locator('.home .seat-light.on').count()).toBe(4)
  expect(await page.locator('.home .device .glow').evaluate(glow => getComputedStyle(glow).opacity)).toBe('1')
  await page.waitForTimeout(500)
  expect(await page.locator('.home .device').evaluate(device => [...device.querySelectorAll('.outer, .inner, .bend')].map(ring => [getComputedStyle(ring).rotate, getComputedStyle(ring).transform]))).toEqual(Array(3).fill(['none', 'none']))
})
