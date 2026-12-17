import { expect, test, type Page } from '@playwright/test'
import { FRIDAY, groupWith } from './atlas-group.js'
import { knockOut, openStart, startGame } from './helpers.js'
import { openTab, openTopic, phone, startGroup, test as phoneTest } from './phones.js'

/* Android's back button, as a step back in the history. Chrome on a phone sends it to the app's CloseWatcher instead, and only the press
   that leaves goes to the history; Escape is the same close request on a computer, so the tests of two presses in a row press it in
   Chromium. Safari's swipe back is the step back in the history. */

test.use({ serviceWorkers: 'block' })

/** Something else before the app in the history, to see that the app was left. */
const BEFORE = '/icons/icon.svg'

const exitHint = (page: Page) => page.getByRole('status').filter({ hasText: 'Press back again to exit' })
const home = (page: Page) => page.getByRole('heading', { name: 'Deck Atlas' })
const newGame = (page: Page) => page.getByRole('dialog', { name: 'New game' })
const end = (page: Page) => page.getByRole('region', { name: 'End of the game' })
const controls = (page: Page) => page.getByRole('toolbar', { name: 'Game controls' })
const startButton = (page: Page) => page.getByRole('button', { name: 'Start game' })

async function back(page: Page) {
  await page.goBack()
}

/** Home, with a tap on the device at the bottom edge; the tap also lets the guard go on. */
async function goHome(page: Page) {
  await page.getByRole('button', { name: /^Back to the atlas/ }).click()
  await expect(home(page)).toBeVisible()
}

test('at home the first press asks, a second one within two seconds leaves', async ({ page }) => {
  await page.goto(BEFORE)
  await openStart(page, 3)
  await goHome(page)

  await back(page)
  await expect(exitHint(page)).toBeVisible()
  await expect(home(page)).toBeVisible()
  await back(page)
  await expect(page).toHaveURL(new RegExp(`${BEFORE}$`))
})

test('the message goes away after two seconds, and the next press asks again', async ({ page }) => {
  await page.goto(BEFORE)
  await openStart(page, 3)
  await goHome(page)

  await back(page)
  await expect(exitHint(page)).toBeVisible()
  await expect(exitHint(page)).toBeHidden({ timeout: 3000 })
  await back(page)
  await expect(exitHint(page)).toBeVisible()
  await expect(home(page)).toBeVisible()
})

test('a tap while the message shows keeps the app', async ({ page }) => {
  await page.goto(BEFORE)
  await openStart(page, 3)
  await goHome(page)

  await back(page)
  await expect(exitHint(page)).toBeVisible()
  await home(page).click()
  await expect(exitHint(page)).toBeHidden()
  await back(page)
  await expect(exitHint(page)).toBeVisible()
})

test('from another area back goes home, and only then asks', async ({ page }) => {
  await openStart(page, 3)
  for (const area of ['Atlas', 'Chronicle', 'Settings']) {
    await openTab(page, area)
    await expect(page.getByRole('heading', { name: area, exact: true })).toBeVisible()
    await back(page)
    await expect(home(page)).toBeVisible()
    await expect(exitHint(page)).toBeHidden()
  }
  await back(page)
  await expect(exitHint(page)).toBeVisible()
})

test('from the start table back goes to the window for a new game, then home', async ({ page }) => {
  await openStart(page, 3)
  await back(page)
  await expect(newGame(page)).toBeVisible()
  await expect(startButton(page)).toBeHidden()
  await expect(exitHint(page)).toBeHidden()
  await back(page)
  await expect(newGame(page)).toBeHidden()
  await expect(home(page)).toBeVisible()
  await expect(exitHint(page)).toBeHidden()
  await back(page)
  await expect(exitHint(page)).toBeVisible()

  // Opened from the table's first button, back returns to the table.
  await openTab(page, 'Battlefield')
  await page.getByRole('button', { name: /^Type of game/ }).click()
  await expect(newGame(page)).toBeVisible()
  await back(page)
  await expect(newGame(page)).toBeHidden()
  await expect(startButton(page)).toBeVisible()
})

test('back closes an overlay and nothing else', async ({ page }) => {
  await openStart(page, 3)
  await page.locator('[data-seat="0"]').click()
  const sheet = page.getByRole('dialog', { name: 'Who sits here?' })
  await expect(sheet).toBeVisible()

  await back(page)
  await expect(sheet).toBeHidden()
  await expect(exitHint(page)).toBeHidden()
  await expect(startButton(page)).toBeVisible()
  await back(page)
  await expect(newGame(page)).toBeVisible()
})

test('in a running game back asks, and the game goes on', async ({ page }) => {
  await page.goto(BEFORE)
  await startGame(page, 3)
  await page.getByRole('button', { name: "Decrease Player 1's life" }).click()

  await back(page)
  await expect(exitHint(page)).toBeVisible()
  await expect(controls(page)).toBeVisible()
  // The message lets taps through to the table.
  await page.getByRole('button', { name: "Decrease Player 1's life" }).click()
  await expect(page.locator('[data-player-id="0"] [data-life-total]')).toHaveText('38')
  await expect(exitHint(page)).toBeHidden()

  await back(page)
  await expect(exitHint(page)).toBeVisible()
  await back(page)
  await expect(page).toHaveURL(new RegExp(`${BEFORE}$`))
})

test('the player window closes on back, and the game stays', async ({ page }) => {
  await startGame(page, 3)
  await page.locator('[data-player-id="1"]').getByRole('button', { name: /^Commander damage, poison and counters/ }).click()
  await expect(page.getByRole('dialog', { name: 'Player 2' })).toBeVisible()
  await back(page)
  await expect(page.getByRole('dialog', { name: 'Player 2' })).toBeHidden()
  await expect(controls(page)).toBeVisible()
  await expect(exitHint(page)).toBeHidden()
})

test('in the table menu back goes from a question to the list, then closes the menu', async ({ page }) => {
  await startGame(page, 3)
  const menu = page.getByRole('dialog', { name: 'Menu' })
  for (const [item, question] of [['End game', 'Who won?'], ['Start over', 'Start over?']]) {
    await page.getByRole('button', { name: 'Menu' }).click()
    await menu.getByRole('button', { name: new RegExp(`^${item}`) }).click()
    await expect(menu.getByRole('heading', { name: question })).toBeVisible()

    await back(page)
    await expect(menu.getByRole('heading', { name: question })).toBeHidden()
    await expect(menu.getByRole('heading', { name: 'Changes' })).toBeVisible()
    await back(page)
    await expect(menu).toBeHidden()
    await expect(controls(page)).toBeVisible()
    await expect(exitHint(page)).toBeHidden()
  }
})

test('on the end screen back does what Back to game does', async ({ page }) => {
  await startGame(page, 3)
  await knockOut(page, 1, 'Gave up')
  await knockOut(page, 2, 'Other')
  await expect(end(page)).toBeVisible()

  await back(page)
  await expect(end(page)).toBeHidden()
  await expect(controls(page)).toBeVisible()
  // The last knock-out was taken back, as Back to game does.
  await expect(page.locator('[data-player-id="2"]').getByRole('group')).toBeHidden()
  await expect(page.locator('[data-player-id="1"]').getByRole('group', { name: /out in turn/ })).toBeVisible()
  await expect(exitHint(page)).toBeHidden()

  await back(page)
  await expect(exitHint(page)).toBeVisible()
})

test('back with several fingers down on the life counter', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  await startGame(page, 4)
  const life = (id: number) => page.locator(`[data-player-id="${id}"] [data-life-total]`)
  const finger = async (name: string, id: number) => {
    const box = (await page.getByRole('button', { name }).boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 3, id }
  }
  const one = await finger("Decrease Player 1's life", 1)
  const two = await finger("Increase Player 2's life", 2)
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: (typeof one)[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })

  await touch('touchStart', [one])
  await touch('touchStart', [one, two])
  await back(page)
  await expect(exitHint(page)).toBeVisible()
  await touch('touchEnd', [two])
  await touch('touchEnd', [one])
  await expect(life(0)).toHaveText('39')
  await expect(life(1)).toHaveText('41')

  // A hold during the press stops when lifted, and counts in fives.
  await touch('touchStart', [one])
  await back(page)
  await expect.poll(async () => Number(await life(0).textContent())).toBeLessThanOrEqual(29)
  await touch('touchEnd', [one])
  const afterHold = await life(0).textContent()
  await page.waitForTimeout(800)
  await expect(life(0)).toHaveText(afterHold!)
  await expect(controls(page)).toBeVisible()
})

test('a join link never comes back into the history', async ({ page }) => {
  await page.goto('/#join=not-a-key')
  await expect(page).not.toHaveURL(/#/)
  await openTab(page, 'Settings')
  await openTab(page, 'Atlas')
  await back(page)
  await expect(home(page)).toBeVisible()
  await expect(page).not.toHaveURL(/#/)
  await back(page)
  await expect(exitHint(page)).toBeVisible()
  await expect(page).not.toHaveURL(/#/)
})

/**
 * Back with no tap before it: in Chromium Escape, the close request that Android's back button also is, which goes to the app's
 * CloseWatcher; in WebKit a step back in the history. (A step back through Playwright doesn't skip entries as Chrome's button does, so
 * it can't show chronicle-1 of the emulator test; the CloseWatcher can.)
 */
async function press(page: Page, browserName: string) {
  if (browserName === 'chromium') await page.keyboard.press('Escape')
  else await page.goBack()
}

phoneTest('two presses in a row, with no tap between, go one screen each and then ask', async ({ browser, browserName }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  const gamePage = page.getByRole('region', { name: 'Game' })
  const playerPage = page.getByRole('region', { name: 'Player' })
  const showGames = page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Games' })

  // A game's page: the list, home, the question.
  await openTab(page, 'Chronicle')
  await showGames.click()
  await page.locator('.night-head').first().click()
  await page.locator('.night-games .game').first().click()
  await expect(gamePage).toBeVisible()
  await press(page, browserName)
  await expect(gamePage).toBeHidden()
  await expect(showGames).toBeVisible()
  await press(page, browserName)
  await expect(home(page)).toBeVisible()
  await expect(exitHint(page)).toBeHidden()
  await press(page, browserName)
  await expect(exitHint(page)).toBeVisible()
  await expect(exitHint(page)).toBeHidden({ timeout: 3000 })

  // A player's page with an opponent's on top: the player, the ranking, home.
  await openTab(page, 'Chronicle')
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Players' }).click()
  await page.locator('[data-player="players/wren"]').click()
  await playerPage.locator('.vs:not(.head)').filter({ hasText: 'Isolde' }).click()
  await expect(playerPage.getByRole('heading', { name: 'Isolde' })).toBeVisible()
  await press(page, browserName)
  await expect(playerPage.getByRole('heading', { name: 'Wren' })).toBeVisible()
  await press(page, browserName)
  await expect(playerPage).toHaveCount(0)
  await expect(page.locator('[data-player="players/wren"]')).toBeVisible()
  await press(page, browserName)
  await expect(home(page)).toBeVisible()

  // An area: home, then the question.
  await openTab(page, 'Settings')
  await press(page, browserName)
  await expect(home(page)).toBeVisible()
  await expect(exitHint(page)).toBeHidden()
  await press(page, browserName)
  await expect(exitHint(page)).toBeVisible()
})

phoneTest('Settings: each topic opens its page, back goes one level at a time, and a "?" closes alone', async ({ browser, browserName }) => {
  const page = await phone(browser)
  const heading = (name: string) => page.getByRole('heading', { name, exact: true })
  const topics = page.getByRole('list', { name: 'Topics' })
  await startGroup(page, 'Wren')
  await expect(heading('Friday table is ready')).toBeVisible()

  // The group's page lies above Groups, Groups above the list of topics.
  await press(page, browserName)
  await expect(heading('Groups')).toBeVisible()
  await press(page, browserName)
  await expect(heading('Settings')).toBeVisible()
  await expect(topics.getByRole('button')).toHaveText(['Groups', 'Battlefield', 'Display', 'About'])

  // The pages' own way back goes the same way.
  await openTopic(page, 'Groups')
  await page.getByRole('list', { name: 'Your groups' }).getByRole('button', { name: 'Friday table' }).click()
  await expect(page.getByRole('heading', { name: /^Friday table/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Alias: Wren' })).toBeVisible()
  await page.getByRole('button', { name: 'Groups', exact: true }).click()
  await expect(heading('Groups')).toBeVisible()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await expect(topics).toBeVisible()

  for (const [topic, row] of [['Battlefield', 'Starting life'], ['Display', 'Reduce motion'], ['About', 'Licence']]) {
    await openTopic(page, topic)
    await expect(heading(topic)).toBeVisible()
    await expect(page.getByText(row, { exact: true })).toBeVisible()
    await press(page, browserName)
    await expect(topics).toBeVisible()
  }

  // Battlefield's list of modes lies above Battlefield.
  await openTopic(page, 'Battlefield')
  await page.getByRole('button', { name: /^Type of game/ }).click()
  await expect(heading('Type of game')).toBeVisible()
  await press(page, browserName)
  await expect(heading('Battlefield')).toBeVisible()
  await press(page, browserName)
  await expect(topics).toBeVisible()

  // Display with a "?" open: back closes only the "?", then the page, then Settings.
  await openTopic(page, 'Display')
  await page.getByRole('button', { name: 'About burn-in protection' }).click()
  await expect(page.getByRole('dialog', { name: 'About burn-in protection' })).toBeVisible()
  await press(page, browserName)
  await expect(page.getByRole('dialog', { name: 'About burn-in protection' })).toBeHidden()
  await expect(heading('Display')).toBeVisible()
  await press(page, browserName)
  await expect(topics).toBeVisible()
  await press(page, browserName)
  await expect(home(page)).toBeVisible()
  await expect(exitHint(page)).toBeHidden()
})

phoneTest('back closes an open card as Cancel does, and the page stays', async ({ browser, browserName }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  const gamePage = page.getByRole('region', { name: 'Game' })
  const move = gamePage.locator('[data-part=move]')
  await openTab(page, 'Chronicle')
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Games' }).click()
  await page.locator('.night-head').first().click()
  await page.locator('.night-games .game').first().click()

  await move.getByRole('button', { name: 'Add' }).click()
  await move.getByRole('textbox', { name: 'Winning move' }).fill('Ten goblins')
  await press(page, browserName)
  await expect(move.getByRole('textbox')).toBeHidden()
  await expect(move).toContainText('None')
  await expect(gamePage).toBeVisible()
  await press(page, browserName)
  await expect(gamePage).toBeHidden()
})
