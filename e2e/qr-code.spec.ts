import { expect, type Browser, type Page } from '@playwright/test'
import encodeQR from 'qr'
import { addGroup, openGroupRow, openSettings, openTab, phone, phoneContext, startGroup, test } from './phones.js'

/* The key as a QR code on one phone, scanned in the app on another. A canvas stands in for the camera. */

test.use({ serviceWorkers: 'block' })

const scanButton = (page: Page) => page.getByRole('button', { name: 'Scan QR code' })
const scanner = (page: Page) => page.getByRole('dialog', { name: 'Scan QR code' })
const keyField = (page: Page) => page.getByRole('textbox', { name: 'The group’s key' })
const otherCode = encodeQR('https://example.com/', 'data-url', { scale: 8, border: 4 })

/** A phone in a new group, with its key and a picture of its QR code. */
async function groupPhone(browser: Browser) {
  const page = await phone(browser)
  const key = await startGroup(page, 'Ben')
  const code = await page.getByRole('img', { name: 'The group key as a QR code' }).screenshot()
  return { page, key, code: `data:image/png;base64,${code.toString('base64')}` }
}

/**
 * A phone with Settings' "Join a group" open (its "+", then Type a key) whose camera sees `picture` (a data URL), until `window.showToCamera` changes it. 'denied' refuses the
 * camera, 'none' has no camera. The stream is `window.cameraStream`.
 */
async function scanningPhone(browser: Browser, picture: string, url = '/'): Promise<Page> {
  const context = await phoneContext(browser)
  await context.routeWebSocket(/^wss:/, () => {})
  const page = await context.newPage()
  await page.addInitScript(picture => {
    const scope = window as unknown as { showToCamera(url: string): void; cameraStream: MediaStream }
    const image = new Image()
    scope.showToCamera = url => (image.src = url)
    scope.showToCamera(picture)
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        enumerateDevices: async () => (picture === 'none' ? [] : [{ kind: 'videoinput', deviceId: '', groupId: '', label: '' }]),
        getUserMedia: async () => {
          if (picture === 'denied') throw new DOMException('Permission denied', 'NotAllowedError')
          const canvas = Object.assign(document.createElement('canvas'), { width: 480, height: 640 })
          const context = canvas.getContext('2d')!
          // Redrawn all the time, since a canvas stream only sends a picture when the canvas changes.
          setInterval(() => {
            context.fillStyle = `rgb(90 90 ${90 + Math.round(Math.random() * 4)})`
            context.fillRect(0, 0, canvas.width, canvas.height)
            if (image.complete && image.naturalWidth) context.drawImage(image, 40, 120, 400, 400)
          }, 50)
          scope.cameraStream = canvas.captureStream(20)
          return scope.cameraStream
        },
      },
    })
  }, picture)
  await page.goto(url)
  if (url === '/') await addGroup(page, 'Type a key')
  return page
}

const cameraStopped = (page: Page) =>
  page.evaluate(() => (window as unknown as { cameraStream: MediaStream }).cameraStream.getTracks().every(track => track.readyState === 'ended'))

test('a phone scans the key on another phone’s screen and joins its group', async ({ browser }) => {
  const ben = await groupPhone(browser)
  const anna = await scanningPhone(browser, ben.code)

  await scanButton(anna).click()
  await expect(scanner(anna)).toBeHidden({ timeout: 10_000 })
  await expect(anna.getByText('Get the group’s data first')).toBeVisible()
  // Why nothing may come: the reason stands on the page, not only in the "?" (E4-4).
  await expect(anna.getByText('The other phone must have this group open.')).toBeVisible()
  expect(await cameraStopped(anna)).toBe(true)
  await anna.getByText('Show the key').click()
  await expect(anna.locator('code')).toHaveText(ben.key)
})

test('another QR code is no key, and it keeps looking', async ({ browser }) => {
  const ben = await groupPhone(browser)
  const anna = await scanningPhone(browser, otherCode)

  await scanButton(anna).click()
  await expect(scanner(anna).getByRole('status')).toHaveText('That isn’t a Deck Atlas key.', { timeout: 10_000 })
  await anna.evaluate(code => (window as unknown as { showToCamera(url: string): void }).showToCamera(code), ben.code)
  await expect(anna.getByText('Get the group’s data first')).toBeVisible({ timeout: 10_000 })
})

test('the camera stops when the scanner closes, also when the app goes to the background', async ({ browser }) => {
  const anna = await scanningPhone(browser, otherCode)

  await scanButton(anna).click()
  await expect(scanner(anna).getByRole('status')).toHaveText('That isn’t a Deck Atlas key.', { timeout: 10_000 })
  await scanner(anna).getByRole('button', { name: 'Close' }).click()
  await expect(scanner(anna)).toBeHidden()
  expect(await cameraStopped(anna)).toBe(true)

  await scanButton(anna).click()
  await expect(scanner(anna).getByRole('status')).toHaveText('That isn’t a Deck Atlas key.', { timeout: 10_000 })
  await anna.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(scanner(anna)).toBeHidden()
  expect(await cameraStopped(anna)).toBe(true)
})

test('a camera that isn’t allowed says so, and typing the key still works', async ({ browser }) => {
  const ben = await groupPhone(browser)
  const anna = await scanningPhone(browser, 'denied')

  await scanButton(anna).click()
  await expect(scanner(anna).getByRole('alert')).toHaveText('The camera isn’t allowed. Type the key instead.')
  await scanner(anna).getByRole('button', { name: 'Close' }).click()
  await keyField(anna).fill(ben.key)
  await anna.getByRole('button', { name: 'Join' }).click()
  await expect(anna.getByText('Get the group’s data first')).toBeVisible()
})

test('without a camera there is no scan button', async ({ browser }) => {
  const anna = await scanningPhone(browser, 'none')
  await expect(keyField(anna)).toBeVisible()
  await expect(scanButton(anna)).toBeHidden()
})

test('the back button closes the scanner', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'CloseWatcher is only in Chromium here')
  const anna = await scanningPhone(browser, otherCode)
  // Android's back button can't be pressed here, so this triggers the same CloseWatcher by hand: the app's one, opened as it starts.
  await anna.addInitScript(() => {
    const scope = window as unknown as { CloseWatcher: new () => EventTarget; requestClose(): void }
    const Original = scope.CloseWatcher
    scope.CloseWatcher = class extends Original {
      constructor() {
        super()
        scope.requestClose = () => (this as unknown as { requestClose(): void }).requestClose()
      }
    }
  })
  await openSettings(anna)
  await addGroup(anna, 'Type a key')
  await scanButton(anna).click()
  await expect(scanner(anna)).toBeVisible()
  await anna.evaluate(() => (window as unknown as { requestClose(): void }).requestClose())
  await expect(scanner(anna)).toBeHidden()
  expect(await cameraStopped(anna)).toBe(true)
  await expect(scanButton(anna)).toBeVisible()
})

test('a step back in the history closes the scanner too, without leaving Settings', async ({ browser }) => {
  // Firefox has no CloseWatcher, and Safari's swipe back is such a step too.
  const anna = await scanningPhone(browser, otherCode)
  await scanButton(anna).click()
  await expect(scanner(anna).getByRole('status')).toHaveText('That isn’t a Deck Atlas key.', { timeout: 10_000 })
  await anna.goBack()
  await expect(scanner(anna)).toBeHidden()
  expect(await cameraStopped(anna)).toBe(true)
  await expect(keyField(anna)).toBeVisible()
})

test('a link with the key fills in the field, leaves the address and doesn’t join by itself', async ({ browser }) => {
  const ben = await groupPhone(browser)
  const anna = await scanningPhone(browser, 'none', `/#join=${ben.key.replaceAll(' ', '')}`)

  await expect(keyField(anna)).toHaveValue(ben.key)
  expect(anna.url()).not.toContain('#')
  await expect(anna.getByText('Get the group’s data first')).toBeHidden()
  // The history entry itself lost the key.
  await anna.reload()
  await addGroup(anna, 'Type a key')
  await expect(keyField(anna)).toHaveValue('')
  await keyField(anna).fill(`http://192.168.1.5:5173/#join=${ben.key.replaceAll(' ', '')}`)
  await anna.getByRole('button', { name: 'Join' }).click()
  await expect(anna.getByText('Get the group’s data first')).toBeVisible()

  // On a phone in a group, a link of the same group opens its page, which says so (et-28); the app opens anew, as from the camera. Once that
  // page is left, the message is gone.
  await anna.goto('about:blank')
  await anna.goto(`/#join=${ben.key.replaceAll(' ', '')}`)
  expect(anna.url()).not.toContain('#')
  await expect(anna.getByRole('status')).toHaveText('You’re already in this group.')
  await anna.getByRole('button', { name: 'Settings', exact: true }).click()
  await openGroupRow(anna)
  await expect(anna.getByText('You’re already in')).toBeHidden()
  await anna.getByText('Show the key').click()
  await expect(anna.locator('code')).toHaveText(ben.key)

  // A link of another group fills in joining it, and joins nothing by itself.
  const other = await groupPhone(browser)
  await anna.goto('about:blank')
  await anna.goto(`/#join=${other.key.replaceAll(' ', '')}`)
  await expect(keyField(anna)).toHaveValue(other.key)
  await anna.getByRole('button', { name: 'Settings', exact: true }).click()
  await expect(anna.getByRole('list', { name: 'Your groups' }).getByRole('button')).toHaveCount(1)
})

test('a link opened in a tab that already shows the app fills in the field too, also from another tab of the app', async ({ browser }) => {
  const ben = await groupPhone(browser)
  const anna = await scanningPhone(browser, 'none')
  const link = `#join=${ben.key.replaceAll(' ', '')}`

  // Joining is already open: it opens anew, with the key.
  await anna.evaluate(link => (location.hash = link), link)
  await expect(keyField(anna)).toHaveValue(ben.key)
  expect(anna.url()).not.toContain('#')

  await keyField(anna).fill('')
  await openTab(anna, 'Atlas')
  await anna.evaluate(link => (location.hash = link), link)
  await expect(keyField(anna)).toHaveValue(ben.key)
  expect(anna.url()).not.toContain('#')
})
