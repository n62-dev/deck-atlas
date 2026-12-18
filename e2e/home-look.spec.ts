import { expect, type Page } from '@playwright/test'
import { resize } from './fit.js'
import { expectNoPageOverflow, openStart, settled } from './helpers.js'
import { test } from './phones.js'

/* Home's look from Norman's picks (et-22): sockets where the orbs rest, the orbits behind the device, the title's font and the credits
   behind ten taps on it. The layout (L2), the fan's order and the seat lights' colour are checked in home.spec.ts. */

// With motion, as in home.spec.ts: the sockets stay while orbs move, the orbits turn.
test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'no-preference' } })

const title = (page: Page) => page.getByRole('heading', { name: 'Deck Atlas' })
const wayBack = (page: Page) => page.getByRole('button', { name: /^Back to the atlas/ })
const credits = (page: Page) => page.getByRole('dialog', { name: 'Credits' })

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

test('each orb on the ring sits on a socket; the sockets stay while choosing, and sideways move to the type orbs by fading', async ({ page }) => {
  await openStart(page, 4)
  await wayBack(page).click()
  await expectOrbsOnSockets(page, 'at rest')
  // Standing, the type orbs come out where the portals stood: the same sockets stay, fully there.
  await page.locator('.home .beam').evaluateAll(beams => beams.forEach(beam => beam.setAttribute('data-was', '')))
  await page.getByRole('button', { name: 'Battlefield', exact: true }).click()
  await expectOrbsOnSockets(page, 'choosing')
  expect(await page.locator('.home .beam').evaluateAll(beams => beams.map(beam => [beam.hasAttribute('data-was'), getComputedStyle(beam).opacity]))).toEqual([
    [true, '1'],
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
  const offClock = () => page.evaluate(() => [...document.querySelectorAll('.home :is(.device .gear, .orbits svg, .portal .turn)')].flatMap(ring =>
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
    for (const ring of document.querySelectorAll('.home :is(.device .gear, .orbits svg, .portal .turn)')) for (const animation of ring.getAnimations()) animation.currentTime = 0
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
