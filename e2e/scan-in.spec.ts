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

/** A screenshot of the page into the scratchpad (not committed). */
async function shot(page: Page, name: string) {
  await page.screenshot({ path: `/tmp/claude-1000/s/600918373512/scratchpad/${name}.png` })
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

  // Three steps on each phone, each counting its own. A step label is a small line above the step's button or status; the button has only its own words.
  const label = (page: Page) => page.locator('.step-label')
  const back = (page: Page) => page.locator('.settings-step').getByRole('button', { name: 'Back', exact: true })
  // The admin, step 1: a dashed box and "Scan", no camera and no code yet.
  await expect(admin.getByText('Scan the device first')).toBeVisible()
  await expect(admin.getByRole('img', { name: 'Your code as a QR code' })).toHaveCount(0)
  await expect(admin.getByLabel('Camera')).toHaveCount(0)
  await expect(label(admin)).toHaveText(['Step 1'])
  await expect(admin.getByRole('button', { name: 'Scan', exact: true })).toBeVisible()
  // The new phone, step 1: a dashed box "Let the admin scan your code" and "OK", no Back, no code yet.
  await expect(newcomer.getByText('Let the admin scan your code')).toBeVisible()
  await expect(label(newcomer)).toHaveText(['Step 1'])
  await expect(newcomer.getByRole('img', { name: 'Your code as a QR code' })).toHaveCount(0)
  await expect(newcomer.getByLabel('Camera')).toHaveCount(0)
  await expect(back(newcomer)).toHaveCount(0)
  await shot(admin, 'steps-admin-1-dashed')
  await shot(newcomer, 'steps-new-1-intro')
  // "Scan" opens the camera in the admin's box (the dashed box is gone); the other phone's code is scanned, and the admin's own code takes the camera's place.
  await admin.getByRole('button', { name: 'Scan', exact: true }).click()
  await expect(admin.getByLabel('Camera')).toBeVisible()
  await expect(admin.getByText('Scan the device first')).toHaveCount(0)
  await shot(admin, 'steps-admin-2-camera')
  // "Back" under the camera goes one step back, to the dashed box.
  await back(admin).click()
  await expect(admin.getByText('Scan the device first')).toBeVisible()
  await expect(admin.getByLabel('Camera')).toHaveCount(0)
  // The new phone, step 2: "OK" shows its code, with "Next" and "Back" (to step 1); "Back" and "OK" again.
  await newcomer.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(newcomer.getByRole('img', { name: 'Your code as a QR code' })).toBeVisible()
  await expect(label(newcomer)).toHaveText(['Step 2'])
  await shot(newcomer, 'steps-new-2-code')
  await back(newcomer).click()
  await expect(newcomer.getByText('Let the admin scan your code')).toBeVisible()
  await newcomer.getByRole('button', { name: 'OK', exact: true }).click()
  await admin.getByRole('button', { name: 'Scan', exact: true }).click()
  await look(admin, newcomer)
  // The admin, step 2: its own code in the box and the wait, with a Cancel; no camera.
  await expect(admin.getByText('Waiting for the new device…')).toBeVisible({ timeout: 20_000 })
  await expect(admin.getByRole('img', { name: 'Your code as a QR code' })).toBeVisible()
  await expect(admin.getByLabel('Camera')).toHaveCount(0)
  await expect(admin.getByText('Scan the device first')).toHaveCount(0)
  await expect(label(admin)).toHaveText(['Step 2'])
  await expect(admin.getByRole('button', { name: 'Cancel', exact: true })).toBeVisible()
  await shot(admin, 'steps-admin-3-own-code')
  // Cancel stops the joining and goes back to step 1 (not out of the screen). The new phone had not scanned yet, so it is still at its code.
  await admin.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(admin.getByText('Scan the device first')).toBeVisible()
  await expect(admin.getByRole('heading', { name: 'Add a device' })).toBeVisible()
  await expect(label(admin)).toHaveText(['Step 1'])
  // Again, this time to the end: the new phone's "Next" gives its step 3.
  await admin.getByRole('button', { name: 'Scan', exact: true }).click()
  await look(admin, newcomer)
  await expect(admin.getByText('Waiting for the new device…')).toBeVisible({ timeout: 20_000 })
  await newcomer.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(newcomer.getByText('Scan the admin’s code')).toBeVisible()
  await expect(label(newcomer)).toHaveText(['Step 3'])
  await expect(newcomer.getByRole('img', { name: 'Your code as a QR code' })).toHaveCount(0)
  await expect(newcomer.getByLabel('Camera')).toHaveCount(0)
  await shot(newcomer, 'steps-new-3-dashed')
  await back(newcomer).click()
  await expect(newcomer.getByRole('img', { name: 'Your code as a QR code' })).toBeVisible()
  await newcomer.getByRole('button', { name: 'Next', exact: true }).click()
  await look(newcomer, admin)
  await newcomer.getByRole('button', { name: 'Scan', exact: true }).click()
  await expect(newcomer.getByLabel('Camera')).toBeVisible()
  await expect(back(newcomer)).toBeVisible()
  await shot(newcomer, 'steps-new-3-camera')
  // After the scan the new phone goes on by itself, with no Join button and no step label: the group, the admin, and "Wren is adding this device…" with a Cancel.
  await expect(newcomer.getByText('Wren is adding this device…')).toBeVisible({ timeout: 30_000 })
  await expect(newcomer.getByRole('heading', { name: 'Friday table' })).toBeVisible()
  await expect(newcomer.getByText('The admin is Wren.')).toBeVisible()
  await expect(newcomer.getByRole('button', { name: /^Join / })).toHaveCount(0)
  await expect(label(newcomer)).toHaveCount(0)
  await expect(newcomer.getByText('Check code')).toHaveCount(0)
  await shot(newcomer, 'steps-new-4-waiting')
  // The admin, step 3: the player and "Add", with a Cancel.
  await admin.getByRole('button', { name: '+ New player' }).click({ timeout: 30_000 })
  await admin.getByLabel('New player’s name').fill('Tobin')
  await expect(label(admin)).toHaveText(['Step 3'])
  await expect(admin.getByRole('button', { name: 'Cancel', exact: true })).toBeVisible()
  await shot(admin, 'steps-admin-4-player')
  await admin.getByRole('button', { name: /^Add( with the lock)?$/ }).click()
  // The screen closes by itself, back in the admin panel, which says what was added.
  await expect(admin.getByText('Tobin was added').first()).toBeVisible({ timeout: 30_000 })
  await expectMe(newcomer, 'Tobin')
  // A toast, for the new phone and for the admin, and then it is gone: nothing stays in a box on the page.
  await expect(newcomer.getByRole('status').filter({ hasText: 'Tobin was added' })).toBeVisible()
  await leavePanel(admin)
  await expect(admin.getByRole('status').filter({ hasText: 'Tobin was added' })).toHaveCount(0, { timeout: 10_000 })
  await expect(newcomer.getByRole('status').filter({ hasText: 'Tobin was added' })).toHaveCount(0, { timeout: 10_000 })
  await expect(admin.getByText('Tobin was added')).toHaveCount(0)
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
  await admin.getByRole('button', { name: 'Scan', exact: true }).click()
  // The admin scans its code. A link counts as text (review F9): both screens show the same check code.
  await look(admin, opened)
  const code = /^[2-9A-Z]{4}(-[2-9A-Z]{4}){3}$/
  await expect(admin.getByRole('status').locator('strong')).toHaveText(code, { timeout: 30_000 })
  const check = (await admin.getByRole('status').locator('strong').textContent())!
  await expect(opened.getByRole('status').locator('strong')).toHaveText(check, { timeout: 30_000 })
  // The names of the group go to the new device only after the admin says they match.
  await expect(opened.getByText('The admin is Wren.')).toHaveCount(0)
  await expect(opened.locator('.step-label')).toHaveCount(0)
  await admin.getByRole('button', { name: 'Matches', exact: true }).click()
  await opened.getByRole('button', { name: 'Matches', exact: true }).click()
  // No Join button: it goes on by itself.
  await expect(opened.getByText('Wren is adding this device…')).toBeVisible({ timeout: 30_000 })
  await expect(opened.getByRole('button', { name: /^Join / })).toHaveCount(0)
})

test('an iPhone’s browser says to add the app to the Home Screen first, and joins nothing', async ({ browser }) => {
  const context = await phoneContext(browser, { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Mobile/15E148 Safari/604.1', serviceWorkers: 'block' })
  await context.routeWebSocket(/^wss:/, () => {})
  const page = await context.newPage()
  await page.goto('/#pair=1.AAAA.BBBB')
  await expect(page.getByText('Add the app to the Home Screen first, and scan from there.')).toBeVisible()
  await expect(page.getByRole('button', { name: /Scan/ })).toHaveCount(0)
})
