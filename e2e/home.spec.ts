import { expect, type Page } from '@playwright/test'
import { FRIDAY, groupWith, records } from './atlas-group.js'
import { expectApart, homeBoxes, inside, resize, SIZES, wideFont } from './fit.js'
import { expectNoPageOverflow, openStart, settled, startGame } from './helpers.js'
import { openTab, phone, startGroup, test } from './phones.js'

/* Home is the atlas device: Battlefield at its core, Atlas, Chronicle and Settings as portals around it. The way back is the same device,
   half visible at the bottom edge. */

// With motion, unlike the other tests: the device rises and turns, and presses must still find it.
test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'no-preference' } })

const home = (page: Page) => page.getByRole('heading', { name: 'Deck Atlas' })
const wayBack = (page: Page) => page.getByRole('button', { name: /^Back to the atlas/ })
const newGame = (page: Page) => page.getByRole('dialog', { name: 'New game' })
const startButton = (page: Page) => page.getByRole('button', { name: 'Start game' })
const typeButton = (page: Page) => page.getByRole('button', { name: /^Type of game/ })
const lights = (page: Page) => page.locator('.seat-light.on')
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })

/** Where each area stands in the fan above the device, in degrees from straight up: home's order (L2, et-22). */
const FAN = { Chronicle: -66, Settings: -22, Battlefield: 22, Atlas: 66 }

/** Where the device stands once it has risen from the bottom edge, half a second after an area opened. Measured earlier, the press can
 *  miss it, below the screen's edge. It also waits until the screen has come to rest: the start screen opens out of the core after "To
 *  the table" (its Start game shows meanwhile), and until it is open nothing takes taps, the way back neither. */
async function deviceBox(page: Page) {
  await settled(page)
  await expect(page.locator('main')).not.toHaveAttribute('inert')
  return (await wayBack(page).boundingBox())!
}

test('the app opens on the atlas device; each area opens from it, and a tap on the device at the bottom comes home', async ({ page }) => {
  await openStart(page, 3)
  await page.reload()
  await expect(home(page)).toBeVisible()
  await expect(wayBack(page)).toBeHidden()
  await expect(page.getByRole('navigation', { name: 'Main' })).toHaveCount(0)

  for (const name of ['Atlas', 'Chronicle', 'Settings']) {
    await page.getByRole('button', { name, exact: true }).click()
    await expect(heading(page, name)).toBeVisible()
    await expect(home(page)).toBeHidden()
    await expectNoPageOverflow(page)
    await wayBack(page).click()
    await expect(home(page)).toBeVisible()
    await expect(wayBack(page)).toBeHidden()
  }

  // Battlefield, the core: the window for a new game first, then the table.
  await page.getByRole('button', { name: 'Battlefield', exact: true }).click()
  await expect(newGame(page)).toBeVisible()
  await newGame(page).getByRole('button', { name: 'Enter', exact: true }).click()
  await expect(startButton(page)).toBeVisible()
  await expect(newGame(page)).toBeHidden()
  await expectNoPageOverflow(page)
  await wayBack(page).click()
  await expect(home(page)).toBeVisible()
})

// The phone's browser sends a click after the finger lifts, aimed at what lies under it by then: home, where the portal's orb was flying
// back up past the finger, and opened the area again (Norman's Fairphone and iPhone, 2026-12-17). Mouse clicks in the other tests don't
// show it. A real tap, in Chromium and WebKit alike: pointerdown, touchstart, pointerup, touchend, then the mouse events and the click.
test('a tap with a finger on the device comes home, and the click that follows opens nothing', async ({ page }) => {
  await page.goto('/')
  for (const name of ['Atlas', 'Chronicle', 'Settings']) {
    await page.getByRole('button', { name, exact: true }).click()
    await expect(heading(page, name)).toBeVisible()
    const box = await deviceBox(page)
    await page.touchscreen.tap(box.x + box.width / 2, box.y + 25)
    await settled(page)
    await expect(heading(page, name)).toBeHidden()
    await expect(home(page)).toBeVisible()
  }
})

test('press and slide on the device goes straight to another area', async ({ page }) => {
  await openStart(page, 3)
  const box = await deviceBox(page)
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  async function slide(name: keyof typeof FAN) {
    const angle = (FAN[name] * Math.PI) / 180
    await page.mouse.move(middle.x, box.y + 20)
    await page.mouse.down()
    for (const r of [60, 100, 140]) await page.mouse.move(middle.x + r * Math.sin(angle), middle.y - r * Math.cos(angle))
    await page.mouse.up()
  }

  await slide('Settings')
  await expect(heading(page, 'Settings')).toBeVisible()
  await slide('Atlas')
  await expect(heading(page, 'Atlas')).toBeVisible()
  await slide('Chronicle')
  await expect(heading(page, 'Chronicle')).toBeVisible()
  // Battlefield straight to the table, without the window.
  await slide('Battlefield')
  await expect(startButton(page)).toBeVisible()
  await expect(newGame(page)).toBeHidden()

  // Held and let go without pointing anywhere: nothing changes.
  await page.mouse.move(middle.x, box.y + 20)
  await page.mouse.down()
  await page.waitForTimeout(400)
  await page.mouse.up()
  await expect(startButton(page)).toBeVisible()
  await expect(home(page)).toBeHidden()
})

test('press and slide with another finger down, and a second finger on the device', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  await openStart(page, 3)
  const box = await deviceBox(page)
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  const client = await page.context().newCDPSession(page)
  type Finger = { x: number; y: number; id: number }
  // touchStart and touchMove take every finger that is down, touchEnd the ones being lifted.
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: Finger[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const onDevice: Finger = { x: middle.x, y: box.y + 20, id: 1 }
  const toward = (name: keyof typeof FAN, r: number): Finger => {
    const angle = (FAN[name] * Math.PI) / 180
    return { x: middle.x + r * Math.sin(angle), y: middle.y - r * Math.cos(angle), id: 1 }
  }
  const elsewhere: Finger = { x: 60, y: 200, id: 2 }

  // Another finger rests on the screen the whole time.
  await touch('touchStart', [elsewhere])
  await touch('touchStart', [elsewhere, onDevice])
  for (const r of [60, 100, 140]) await touch('touchMove', [elsewhere, toward('Chronicle', r)])
  await touch('touchEnd', [toward('Chronicle', 140)])
  await touch('touchEnd', [elsewhere])
  await expect(heading(page, 'Chronicle')).toBeVisible()

  // Another finger comes down and goes up during the slide.
  await touch('touchStart', [onDevice])
  await touch('touchMove', [toward('Settings', 60)])
  await touch('touchStart', [toward('Settings', 60), elsewhere])
  await touch('touchMove', [toward('Settings', 100), elsewhere])
  await touch('touchEnd', [elsewhere])
  await touch('touchMove', [toward('Settings', 140)])
  await touch('touchEnd', [toward('Settings', 140)])
  await expect(heading(page, 'Settings')).toBeVisible()

  // A second finger on the device itself changes nothing: the first one decides.
  const alsoOnDevice: Finger = { x: middle.x + 25, y: box.y + 25, id: 3 }
  await touch('touchStart', [onDevice])
  await touch('touchStart', [onDevice, alsoOnDevice])
  for (const r of [60, 100, 140]) await touch('touchMove', [toward('Atlas', r), alsoOnDevice])
  await touch('touchEnd', [alsoOnDevice])
  await touch('touchEnd', [toward('Atlas', 140)])
  await expect(heading(page, 'Atlas')).toBeVisible()

  // A tap with another finger down still goes home.
  await touch('touchStart', [elsewhere])
  await touch('touchStart', [elsewhere, onDevice])
  await touch('touchEnd', [onDevice])
  await touch('touchEnd', [elsewhere])
  await expect(home(page)).toBeVisible()
})

test('the window for a new game: type orbs round the device, players, turn order balance and a light for every seat', async ({ page }) => {
  await openStart(page, 4)
  await wayBack(page).click()
  await page.getByRole('button', { name: 'Battlefield', exact: true }).click()
  const window = newGame(page)
  const type = (label: string) => page.getByRole('group', { name: 'Type of game' }).getByRole('button', { name: label, exact: true })
  const count = (n: number) => window.getByRole('group', { name: 'Number of players' }).getByRole('button', { name: String(n), exact: true })
  const balance = window.getByRole('switch', { name: /^Turn order balance/ })
  await expect(type('Free-for-all')).toHaveAttribute('aria-pressed', 'true')
  await expect(count(4)).toHaveAttribute('aria-pressed', 'true')
  await expect(lights(page)).toHaveCount(4)
  await expectNoPageOverflow(page)
  // The types stand evenly round the device in the order of the list: in pairs from the top down, the chosen one grown with its line under it.
  await expect(page.getByRole('group', { name: 'Type of game' }).getByRole('button')).toHaveText([/Free-for-all/, /Duel/, /Two-Headed Giant/, /Archenemy/, /Emperor/, /Star/])
  await expect(type('Free-for-all')).toContainText('4 players')
  // Measured once they have come out of the device and the chosen one has grown.
  await settled(page)
  const boxes = await Promise.all(['Free-for-all', 'Duel', 'Two-Headed Giant', 'Archenemy', 'Emperor', 'Star'].map(async label => (await type(label).boundingBox())!))
  const [chosen, duel] = boxes
  // In pairs from the top down, the first of each on the right.
  for (let i = 0; i < 6; i += 2) {
    expect(boxes[i + 1].x + boxes[i + 1].width).toBeLessThan(boxes[i].x)
    if (i > 0) expect(boxes[i].y).toBeGreaterThan(boxes[i - 2].y)
  }
  expect(Math.abs(chosen.width - duel.width * 1.32)).toBeLessThan(2)
  // Nothing round the device touches the window below, and every orb is on the screen.
  const room = (await window.boundingBox())!
  for (const label of ['Free-for-all', 'Duel', 'Two-Headed Giant', 'Archenemy', 'Emperor', 'Star']) {
    const orb = (await type(label).boundingBox())!
    expect(orb.y + orb.height, label).toBeLessThan(room.y)
    expect(orb.x, label).toBeGreaterThanOrEqual(0)
    expect(orb.x + orb.width, label).toBeLessThanOrEqual(page.viewportSize()!.width)
  }

  await count(6).click()
  await expect(lights(page)).toHaveCount(6)
  await count(2).click()
  await expect(type('Duel')).toHaveAttribute('aria-pressed', 'true')
  await expect(lights(page)).toHaveCount(2)
  await expect(balance).toBeDisabled()

  await type('Two-Headed Giant').click()
  await expect(count(4)).toHaveAttribute('aria-pressed', 'true')
  for (const n of [2, 3, 5, 6]) await expect(count(n)).toBeDisabled()
  await expect(lights(page)).toHaveCount(4)
  // Both teams' lights are blue (Norman, et-22).
  expect(await lights(page).evaluateAll(all => [...new Set(all.map(light => getComputedStyle(light).backgroundColor))])).toEqual(['rgb(127, 208, 240)'])

  await type('Free-for-all').click()
  await expect(balance).toBeEnabled()
  await expect(balance).toHaveAttribute('aria-checked', 'false')
  await balance.click()
  await expect(balance).toHaveAttribute('aria-checked', 'true')

  // The way back is its Back: it goes home and keeps what was chosen.
  await wayBack(page).click()
  await expect(window).toBeHidden()
  await expect(page.getByRole('button', { name: 'Atlas', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Battlefield', exact: true }).click()
  await expect(count(4)).toHaveAttribute('aria-pressed', 'true')
  await expect(balance).toHaveAttribute('aria-checked', 'true')

  await window.getByRole('button', { name: 'Enter', exact: true }).click()
  await expect(typeButton(page)).toContainText('Free-for-all')
  await expect(typeButton(page)).toContainText('4 players')
  await expect(page.locator('.start .seat')).toHaveCount(4)

  // The first button of the table opens it again, and the way back returns to the table.
  await typeButton(page).click()
  await count(3).click()
  await page.getByRole('button', { name: /^Back to the start screen/ }).click()
  await expect(page.locator('.start .seat')).toHaveCount(3)
  await expect(typeButton(page)).toContainText('3 players')

  // A second tap on the chosen orb goes to the table, like "Enter".
  await typeButton(page).click()
  await type('Duel').click()
  await expect(type('Duel')).toHaveAttribute('aria-pressed', 'true')
  await type('Duel').click()
  await expect(window).toBeHidden()
  await expect(typeButton(page)).toContainText('Duel')
  await expect(page.locator('.start .seat')).toHaveCount(2)
})

test('closing the window, the type orbs fade riding along with the device; the portals take taps meanwhile; nothing moves with Reduce motion', async ({ page }) => {
  await openStart(page, 4)
  await wayBack(page).click()
  const core = page.getByRole('button', { name: 'Battlefield', exact: true })
  const types = page.locator('.types')
  await core.click()
  await settled(page)
  // While they fade they take no taps, and ride along with the device as it slides back down: where the top orb stands from the device's
  // middle, in device widths, stays. Watched in the page from before the press, as the fade is over in 0.2 s. They are gone once
  // everything rests.
  const watching = types.evaluate(async (group: HTMLElement) => {
    const orb = group.firstElementChild!
    const place = () => {
      const [box, device] = [orb.getBoundingClientRect(), document.querySelector('.map')!.getBoundingClientRect()]
      return { y: device.y + device.height / 2, from: (box.y + box.height / 2 - device.y - device.height / 2) / device.width }
    }
    const frame = () => new Promise(requestAnimationFrame)
    while (!group.inert) await frame()
    const [animation, before] = [getComputedStyle(orb).animationName, place()]
    let after = before
    for (; group.isConnected; await frame()) after = place()
    return { animation, before, after }
  })
  await wayBack(page).click()
  const fading = await watching
  expect(fading.animation).toMatch(/fade-away/)
  expect(fading.after.y).toBeGreaterThan(fading.before.y + 20)
  expect(fading.after.from).toBeCloseTo(fading.before.from, 1)
  await expect(newGame(page)).toBeHidden()
  await settled(page)
  await expect(types).toHaveCount(0)

  // Atlas takes its tap while they fade.
  await core.click()
  await settled(page)
  await wayBack(page).click()
  await page.getByRole('button', { name: 'Atlas', exact: true }).click()
  await expect(heading(page, 'Atlas')).toBeVisible()

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await wayBack(page).click()
  await core.click()
  await expect(types).toBeVisible()
  await wayBack(page).click()
  expect(await types.count()).toBe(0)
})

test('the orb of a portal flies down and is the way back, with a halo once it rests; lists keep room at their end', async ({ page }) => {
  await openStart(page, 4)
  await wayBack(page).click()
  for (const name of ['Settings', 'Atlas']) {
    await page.getByRole('button', { name, exact: true }).click()
    await expect(heading(page, name)).toBeVisible()
    // On its way it has no halo; once it rests there it has.
    await expect(wayBack(page)).toHaveClass(/resting/)
    const orb = await deviceBox(page)
    // The list runs to the bottom, under the orb, and its last row scrolls 32 px above it.
    const end = await page.evaluate(() => {
      const scroller = [...document.querySelectorAll<HTMLElement>('main *')].find(el => el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflowY === 'auto')
      if (!scroller) return null
      scroller.scrollTop = scroller.scrollHeight
      const last = [...scroller.querySelectorAll('button, a, p, li')].filter(el => el.checkVisibility() && el.getBoundingClientRect().height > 0).at(-1)!
      return { bottom: last.getBoundingClientRect().bottom, scroller: scroller.getBoundingClientRect().bottom }
    })
    if (end) {
      expect(end.scroller, name).toBeGreaterThan(orb.y + 40)
      expect(end.bottom, name).toBeLessThanOrEqual(orb.y - 30)
    }
    await wayBack(page).click()
    await expect(home(page)).toBeVisible()
  }
})

const lastGame = (page: Page) => page.getByRole('button', { name: /^Last game, / })

test('the latest game at the bottom: when, who won with which deck, or a draw; a tap opens its page; none before the first game', async ({ browser }) => {
  // No group, then a group without games: no line.
  const page = await phone(browser)
  await wayBack(page).click()
  await expect(home(page)).toBeVisible()
  await expect(lastGame(page)).toHaveCount(0)
  await openTab(page, 'Settings')
  await startGroup(page, 'Mira')
  await wayBack(page).click()
  await expect(home(page)).toBeVisible()
  await expect(lastGame(page)).toHaveCount(0)

  // The made-up group's latest game, on 4 November: Tobin won with Wren's Krenko.
  const friday = await phone(browser)
  await groupWith(friday, FRIDAY)
  await wayBack(friday).click()
  await expect(lastGame(friday)).toHaveText(/^Last game, 4 November( 2026)?Tobin won with Krenko$/)
  await expectNoPageOverflow(friday)

  // Two fingers at once, on the line and on Atlas: at most one area opens, and the next tap works.
  if (browser.browserType().name() === 'chromium') {
    const centre = async (name: RegExp | string) => {
      const box = (await friday.getByRole('button', { name, exact: typeof name === 'string' }).boundingBox())!
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    }
    const fingers = [{ ...(await centre(/^Last game, /)), id: 1 }, { ...(await centre('Atlas')), id: 2 }]
    const client = await friday.context().newCDPSession(friday)
    const touch = (type: 'touchStart' | 'touchEnd', touchPoints: typeof fingers) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
    await touch('touchStart', fingers.slice(0, 1))
    await touch('touchStart', fingers)
    await touch('touchEnd', fingers.slice(1))
    await touch('touchEnd', fingers.slice(0, 1))
    await friday.waitForTimeout(300)
    expect(await friday.getByRole('heading', { name: /^(Atlas|Chronicle)$/ }).count()).toBeLessThanOrEqual(1)
    if (await wayBack(friday).isVisible()) await wayBack(friday).click()
  }
  // A tap opens that game's page in Chronicle (fb-7); back goes to Chronicle's list of games, then home.
  await lastGame(friday).tap()
  const gamePage = friday.getByRole('region', { name: 'Game', exact: true })
  await expect(gamePage).toBeVisible()
  await expect(gamePage).toContainText('Tobin')
  await gamePage.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(heading(friday, 'Chronicle')).toBeVisible()
  await expect(friday.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Games' })).toHaveAttribute('aria-pressed', 'true')

  // While the window for a new game is open the line fades and catches no taps.
  await wayBack(friday).click()
  await friday.getByRole('button', { name: 'Battlefield', exact: true }).click()
  await expect(newGame(friday)).toBeVisible()
  await expect(lastGame(friday)).toHaveCSS('pointer-events', 'none')
})

// Norman, 2026-12-17 (et-10): evenly round the device, at 120°; since et-22 (L2) Settings at the top, Chronicle left, Atlas right. The device
// takes its size from the room the whole group needs (Home.svelte).
test('standing, Settings, Chronicle and Atlas stand evenly round the device, and the whole group fits on every phone', async ({ browser }) => {
  const page = await phone(browser)
  await wideFont(page)
  await groupWith(page, FRIDAY)
  await wayBack(page).click()
  for (const size of SIZES) {
    const label = `${size.width}×${size.height}`
    await resize(page, size)
    await settled(page)
    await expect(lastGame(page)).toBeVisible()
    // The device is round: the boxes of the portals below its sides meet its box, so it is measured as a circle.
    const boxes = await homeBoxes(page)
    const round = boxes.find(box => box.what === 'the device')!
    expectApart(boxes.filter(box => box !== round), size, label)
    expect(inside(round, size), label).toBe(true)
    const [cx, cy, radius] = [round.x + round.width / 2, round.y + round.height / 2, round.width / 2]
    for (const { what, x, y, width, height } of boxes.filter(box => box !== round)) {
      expect(Math.hypot(Math.max(x - cx, 0, cx - x - width), Math.max(y - cy, 0, cy - y - height)), `${label}: ${what} clear of the device`).toBeGreaterThan(radius)
    }
    await expectNoPageOverflow(page)
    const { device, portals, battlefield } = await page.evaluate(() => {
      const middle = (element: Element) => {
        const r = element.getBoundingClientRect()
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, size: r.width }
      }
      const device = middle(document.querySelector('.home .device')!)
      const core = middle(document.querySelector('.home .core')!)
      const word = document.createRange()
      word.selectNodeContents(document.querySelector('.home .core b')!)
      const text = word.getBoundingClientRect()
      return {
        device,
        // Degrees clockwise from the top, and how far from the device's middle.
        portals: [...document.querySelectorAll('.home .portal')].map(portal => {
          const orb = middle(portal.querySelector('.orb')!)
          const [angle, away] = [(Math.atan2(orb.x - device.x, device.y - orb.y) * 180) / Math.PI, Math.hypot(orb.x - device.x, orb.y - device.y)]
          return { name: portal.getAttribute('aria-label'), angle, away, size: orb.size }
        }),
        // How far the farthest corner of "Battlefield" is from the core's middle, in core radii.
        battlefield: Math.max(...[text.left, text.right].flatMap(x => [text.top, text.bottom].map(y => Math.hypot(x - core.x, y - core.y)))) / (core.size / 2),
      }
    })
    expect(portals.map(portal => portal.name), label).toEqual(['Settings', 'Chronicle', 'Atlas'])
    for (const [i, portal] of portals.entries()) {
      expect(portal.angle, label).toBeCloseTo([0, -120, 120][i], 0)
      expect(portal.away, label).toBeCloseTo(device.size / 2 + 36 + 22, 0)
      expect(portal.size, label).toBeGreaterThanOrEqual(48)
    }
    expect(battlefield, `${label}: "Battlefield" inside the core`).toBeLessThan(1)
  }
})

test('a draw at home names who drew', async ({ browser }) => {
  const draw = records(['Wren', 'Tobin', 'Isolde'], [['Wren', 'Krenko, Mob Boss', 'Krenko', null, null], ['Tobin', 'Kess, Dissident Mage', '', null, null], ['Isolde', 'Edgar Markov', 'Edgar', null, null]], [[['wren:0', 'tobin:1', 'isolde:2'], 0]])
  const game = draw.find(record => record.id === 'games/0') as { result: { winners: number[] } }
  game.result.winners = [0, 1]
  const page = await phone(browser)
  await groupWith(page, draw)
  await wayBack(page).click()
  await expect(lastGame(page)).toContainText('Draw between Wren and Tobin')
})

test('without a group Battlefield opens without the window', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Battlefield', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'No group yet' })).toBeVisible()
  await expect(newGame(page)).toBeHidden()
})

test('the device at the bottom edge is hidden during a game, and a game opens on its table', async ({ page }) => {
  await startGame(page, 3)
  await expect(wayBack(page)).toBeHidden()
  await page.reload()
  await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
  await expect(wayBack(page)).toBeHidden()
  await expect(home(page)).toBeHidden()
})
