import { expect, type Page } from '@playwright/test'
import { FakeRelay } from './fake-relay.js'
import { addGroup, expectMe, leavePanel, openAddDevice, phone, phoneContext, startGroup, test } from './phones.js'

/*
 * Joining by the two scans (docs/members-design.md section 4), with the camera made up: a phone's camera shows whatever picture the test gives it, here the other phone's QR code.
 * Also a joining code opened as a link, and on an iPhone's browser, where it is not used. Made-up names only.
 */

/** The phone has a camera, which sees nothing until `look` gives it a picture. */
async function withCamera(page: Page) {
  await page.addInitScript(() => {
    const devices = navigator.mediaDevices
    devices.enumerateDevices = async () => [{ kind: 'videoinput', deviceId: 'fake', groupId: '', label: 'Fake', toJSON: () => ({}) }] as MediaDeviceInfo[]
    devices.getUserMedia = async () => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 640
      const context = canvas.getContext('2d')!
      setInterval(() => {
        context.fillStyle = '#777'
        context.fillRect(0, 0, 640, 640)
        const picture = (window as unknown as { seen?: HTMLImageElement }).seen
        if (picture?.complete) context.drawImage(picture, 80, 80, 480, 480)
      }, 50)
      return canvas.captureStream(15)
    }
  })
}

/** Points `camera`'s phone at the code on `shown`'s screen. */
async function look(camera: Page, shown: Page) {
  const picture = await shown.getByRole('img', { name: 'Your code as a QR code' }).screenshot()
  await camera.evaluate(source => {
    const image = new Image()
    image.src = source
    ;(window as unknown as { seen?: HTMLImageElement }).seen = image
  }, `data:image/png;base64,${picture.toString('base64')}`)
}

test('two scans, one each way: no check code, the admin picks the player, the new phone gets the group', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  test.slow()
  const relay = new FakeRelay()
  const admin = await phone(browser, relay.serve.bind(relay))
  await startGroup(admin, 'Wren')
  const newcomer = await phone(browser, relay.serve.bind(relay))
  for (const page of [admin, newcomer]) await withCamera(page)
  // The cameras are given to the pages when they load again.
  await admin.reload()
  await newcomer.reload()
  await openAddDevice(admin)
  await addGroup(newcomer, 'Join a group')

  // The admin's camera is on and its own code is not shown yet; the new phone shows its code and a box that opens its camera.
  await expect(admin.getByText('Scan the device first')).toBeVisible()
  await expect(admin.getByRole('img', { name: 'Your code as a QR code' })).toHaveCount(0)
  await expect(admin.getByLabel('Camera')).toBeVisible()
  await expect(newcomer.getByRole('img', { name: 'Your code as a QR code' })).toBeVisible()
  // First scan: the admin scans the new phone's code, and its own code takes the place of the line.
  await look(admin, newcomer)
  await expect(admin.getByText('Waiting for the new device…')).toBeVisible({ timeout: 20_000 })
  await expect(admin.getByRole('img', { name: 'Your code as a QR code' })).toBeVisible()
  await expect(admin.getByText('Scan the device first')).toHaveCount(0)
  // Second scan, the other way.
  await look(newcomer, admin)
  await newcomer.getByRole('button', { name: 'Scan the admin’s code' }).click()
  // Side by side there is no check code; the new phone shows the group and asks.
  await expect(newcomer.getByRole('button', { name: 'Join Friday table' })).toBeVisible({ timeout: 30_000 })
  await expect(newcomer.getByText('The admin is Wren.')).toBeVisible()
  await expect(newcomer.getByText('Check code')).toHaveCount(0)
  await newcomer.getByRole('button', { name: 'Join Friday table' }).click()

  await admin.getByRole('button', { name: '+ New player' }).click({ timeout: 30_000 })
  await admin.getByLabel('New player’s name').fill('Tobin')
  await admin.getByRole('button', { name: /^Add( with the lock)?$/ }).click()
  await expect(admin.getByText('The device is in the group.')).toBeVisible({ timeout: 30_000 })
  await admin.getByRole('button', { name: 'OK', exact: true }).click()
  await expectMe(newcomer, 'Tobin')
  // The result box, for the new phone, and for the admin.
  await expect(newcomer.getByRole('status').filter({ hasText: 'Tobin was added' })).toBeVisible()
  await leavePanel(admin)
  await expect(admin.getByRole('status').filter({ hasText: 'Tobin was added' })).toBeVisible()
  // The group's page lists both by name, once each.
  await expect(admin.getByRole('list', { name: 'People' }).getByRole('listitem')).toHaveCount(2)
})

test('a joining code opened as a link takes it as the other phone’s code', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  test.slow()
  const relay = new FakeRelay()
  const admin = await phone(browser, relay.serve.bind(relay))
  await startGroup(admin, 'Wren')
  await withCamera(admin)
  await admin.reload()
  await openAddDevice(admin)
  // The admin's code as text, from the field of "Join by text".
  await admin.getByRole('button', { name: 'Join by text' }).click()
  const link = await admin.getByRole('textbox', { name: 'Your code' }).inputValue()
  expect(link).toContain('#pair=')
  await admin.getByRole('button', { name: 'Back', exact: true }).last().click()

  const opened = await phone(browser, relay.serve.bind(relay))
  // A link from the camera is a new page load, not a change of the address in the open page.
  await opened.goto('about:blank')
  await opened.goto(`/#pair=${link.split('#pair=')[1]}`)
  // It opens joining, and the address no longer holds the code.
  await expect(opened.getByRole('heading', { name: 'Join a group' })).toBeVisible()
  expect(opened.url()).not.toContain('pair')
  await expect(opened.getByText('Waiting for the admin’s device…')).toBeVisible()
  // The admin scans its code. A link counts as text (review F9): both screens show the same check code.
  await look(admin, opened)
  const code = /^[2-9A-Z]{4}(-[2-9A-Z]{4}){3}$/
  await expect(admin.getByRole('status').locator('strong')).toHaveText(code, { timeout: 30_000 })
  const check = (await admin.getByRole('status').locator('strong').textContent())!
  await expect(opened.getByRole('status').locator('strong')).toHaveText(check, { timeout: 30_000 })
  // The names of the group go to the new device only after the admin says they match.
  await expect(opened.getByRole('button', { name: 'Join Friday table' })).toHaveCount(0)
  await admin.getByRole('button', { name: 'Matches', exact: true }).click()
  await opened.getByRole('button', { name: 'Matches', exact: true }).click()
  await expect(opened.getByRole('button', { name: 'Join Friday table' })).toBeVisible({ timeout: 30_000 })
})

test('an iPhone’s browser says to add the app to the Home Screen first, and joins nothing', async ({ browser }) => {
  const context = await phoneContext(browser, { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Mobile/15E148 Safari/604.1', serviceWorkers: 'block' })
  await context.routeWebSocket(/^wss:/, () => {})
  const page = await context.newPage()
  await page.goto('/#pair=1.AAAA.BBBB')
  await expect(page.getByText('Add the app to the Home Screen first, and scan from there.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Scan the admin’s code' })).toHaveCount(0)
})
