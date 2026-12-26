import { expect, test, type Page } from '@playwright/test'
import { serveInSubfolder } from './app-server.js'
import { resize, unreachable, ZOOM_200 } from './fit.js'
import { discardGame, startGame } from './helpers.js'
import { addGroup } from './phones.js'

// The first screen: home, the atlas device.
const firstScreen = (page: Page) => page.getByRole('heading', { name: 'Deck Atlas' })

test('publishes install metadata and required icons', async ({ page, request }) => {
  await page.goto('/')

  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', './manifest.webmanifest')
  const manifestResponse = await request.get('/manifest.webmanifest')
  expect(manifestResponse.ok()).toBe(true)
  const manifest = await manifestResponse.json()
  expect(manifest).toMatchObject({ name: 'Deck Atlas', display: 'standalone', start_url: './', scope: './' })
  expect(manifest.icons.map((icon: { sizes: string }) => icon.sizes)).toEqual(
    expect.arrayContaining(['192x192', '512x512'])
  )
  for (const icon of manifest.icons) expect((await request.get(`/${icon.src}`)).ok()).toBe(true)
})

test.describe('service worker', () => {
  // A second try would hide a fault that comes now and then (build-10).
  test.describe.configure({ retries: 0 })
  test.skip(({ browserName }) => browserName !== 'chromium', 'Playwright service-worker inspection is Chromium-only')

  let app: Awaited<ReturnType<typeof serveInSubfolder>>
  test.beforeEach(async () => {
    app = await serveInSubfolder()
  })
  test.afterEach(() => app.close())

  test('opens offline, also in a subfolder', async ({ page, context }) => {
    await page.goto(app.url)
    await page.evaluate(() => navigator.serviceWorker.ready)

    await context.setOffline(true)
    await page.reload()
    await expect(firstScreen(page)).toBeVisible()
  })

  test('takes a new version at once, but never during a game', async ({ page, context }) => {
    const update = page.getByRole('button', { name: 'Update' })
    await page.goto(app.url)
    await page.evaluate(() => navigator.serviceWorker.ready)
    // Another address, so a first start that asks about burn-in.
    await page.getByRole('dialog', { name: 'Protect from burn-in' }).getByRole('button', { name: 'No', exact: true }).click()
    await startGame(page, 3, null)
    const caches = () => page.evaluate(async () => (await window.caches.keys()).filter(name => name.startsWith('deck-atlas ')))
    const [before] = await caches()

    app.publishNewVersion()
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready
      await registration.update()
    })
    await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.ready).waiting))
    await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
    await expect(update).toBeHidden()

    // The game is over: the new version is taken at once, without a tap.
    await Promise.all([page.waitForEvent('load'), discardGame(page)])
    await expect(firstScreen(page)).toBeVisible()
    await expect(update).toBeHidden()
    expect(await page.evaluate(async () => Boolean((await navigator.serviceWorker.ready).waiting))).toBe(false)

    // Only the new version's files are kept, and the app opens from them offline, the renamed one too.
    await expect.poll(caches).toHaveLength(1)
    expect(await caches()).not.toEqual([before])
    await context.setOffline(true)
    await page.reload()
    await expect(firstScreen(page)).toBeVisible()
    expect(await page.evaluate(() => [...document.styleSheets].some(sheet => sheet.href?.endsWith('-v2.css') && sheet.cssRules.length > 0))).toBe(true)
  })

  test('offers a new version while a joining is open, and takes it when that is left', async ({ page }) => {
    const update = page.getByRole('button', { name: 'Update' })
    await page.goto(app.url)
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.getByRole('dialog', { name: 'Protect from burn-in' }).getByRole('button', { name: 'No', exact: true }).click()
    // Only a window that the worker controls (from its second load) offers a new version.
    await page.reload()
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
    await addGroup(page, 'Join a group')

    app.publishNewVersion()
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready
      await registration.update()
    })
    await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.ready).waiting))
    await expect(update).toBeVisible()
    // The bar ends above the way back, so neither covers the other (E4-8).
    const [bar, orb] = [page.getByRole('status').filter({ hasText: 'New version' }), page.getByRole('button', { name: /^Back to the atlas/ })]
    expect((await bar.boundingBox())!.y + (await bar.boundingBox())!.height).toBeLessThanOrEqual((await orb.boundingBox())!.y)
    // Also at Chrome's zoom of 200 % (R2-4, et-38): the whole of Update can be pressed.
    await resize(page, ZOOM_200)
    expect((await bar.boundingBox())!.y + (await bar.boundingBox())!.height).toBeLessThanOrEqual((await orb.boundingBox())!.y)
    expect(await unreachable(page, '[role="status"]')).toEqual([])
    await resize(page, { width: 393, height: 727 })

    // Leaving the joining takes the new version at once.
    await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Back', exact: true }).last().click()])
    await expect(update).toBeHidden()
    expect(await page.evaluate(async () => Boolean((await navigator.serviceWorker.ready).waiting))).toBe(false)
  })

  test('Update in one window offers it in another that missed the download (build-4)', async ({ page, context }) => {
    const update = page.getByRole('button', { name: 'Update' })
    // The first window doesn't hear of the download, as when it lay frozen in the background (the installed app while the browser tab is used).
    await page.addInitScript(() => {
      const add = ServiceWorkerRegistration.prototype.addEventListener as (...args: unknown[]) => void
      ServiceWorkerRegistration.prototype.addEventListener = function (this: ServiceWorkerRegistration, ...args: unknown[]) {
        if (args[0] !== 'updatefound') add.apply(this, args)
      }
    })
    await page.goto(app.url)
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.getByRole('dialog', { name: 'Protect from burn-in' }).getByRole('button', { name: 'No', exact: true }).click()
    const other = await context.newPage()
    await other.goto(app.url)
    for (const window of [page, other]) {
      await window.reload()
      await window.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
    }
    // The first window has a joining open, so that it keeps the bar; the other takes the new version by itself as soon as it has it.
    await addGroup(page, 'Join a group')

    app.publishNewVersion()
    await Promise.all([other.waitForEvent('load'), other.evaluate(async () => (await navigator.serviceWorker.ready).update()).catch(() => {})])
    // The other window switched the shared worker: the first one, which has the old files no more, offers the reload.
    await expect(update).toBeVisible()
    await Promise.all([page.waitForEvent('load'), update.click()])
    await expect(firstScreen(page)).toBeVisible()
    await expect(update).toBeHidden()
  })

  test('keeps the old version when a file comes from another version (build-8)', async ({ page }) => {
    await page.goto(app.url)
    await page.evaluate(() => navigator.serviceWorker.ready)
    const download = () =>
      page.evaluate(async () => {
        const registration = await navigator.serviceWorker.ready
        await registration.update()
        const worker = registration.installing
        while (worker?.state === 'installing') await new Promise(resolve => worker.addEventListener('statechange', resolve, { once: true }))
        return worker?.state
      })

    app.publishNewVersion({ mixed: true })
    expect(await download()).toBe('redundant')
    app.publishNewVersion()
    expect(await download()).toBe('installed')
  })
})

test('Escape, which browsers treat like the back button, closes the menu and keeps the game', async ({ page }) => {
  await startGame(page, 4)
  const menu = page.getByRole('dialog', { name: 'Menu' })

  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(menu).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()

  await page.getByRole('button', { name: 'Menu' }).click()
  await menu.getByRole('button', { name: /^Start over/ }).click()
  await expect(menu.getByRole('heading', { name: 'Start over' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
})

test('a close request from the browser closes the panel', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'CloseWatcher is only in Chromium here')
  // Android's back button can't be pressed here, so this triggers the same CloseWatcher by hand: the app's one, which back-button.ts
  // opens again after each press.
  await page.addInitScript(() => {
    const scope = window as unknown as { CloseWatcher: new () => EventTarget; requestClose(): void }
    const Original = scope.CloseWatcher
    scope.CloseWatcher = class extends Original {
      constructor() {
        super()
        scope.requestClose = () => (this as unknown as { requestClose(): void }).requestClose()
      }
    }
  })
  await startGame(page, 3)
  const requestClose = () => page.evaluate(() => (window as unknown as { requestClose(): void }).requestClose())
  await page.getByRole('button', { name: 'Menu' }).click()
  await requestClose()
  await expect(page.getByRole('dialog')).toBeHidden()

  // In the menu a question goes back to the list first; two presses in a row, with no tap between, close the menu.
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('button', { name: /^Discard game/ }).click()
  await requestClose()
  await expect(page.getByRole('heading', { name: 'Discard game' })).toBeHidden()
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
  await requestClose()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
})
