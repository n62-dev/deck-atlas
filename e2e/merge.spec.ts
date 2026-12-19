import { expect, type Page } from '@playwright/test'
import { groupWith, records } from './atlas-group.js'
import { expectNoPageOverflow } from './helpers.js'
import { openSettings, openTab, openTopic, phone, test } from './phones.js'

/* Merging a player or deck added twice (et-30): the notice, the pick, the two side by side, "Merge for good", and the switch in Display.
   A made-up group: a second "Tobin" was added at a night without Wi-Fi, and Fenn's Yuriko twice. Everyone but the phone's Mira is a guest. */

const group = (() => {
  const made = records(
    ['Wren', 'Tobin', 'Isolde', 'Fenn', 'Tobi'],
    [
      ['Wren', 'Krenko, Mob Boss', 'Krenko', null, null],
      ['Tobin', 'Atraxa, Praetors’ Voice', 'Atraxa', null, null],
      ['Isolde', 'Meren of Clan Nel Toth', 'Meren', null, null],
      // With a style, so the list shows them (decks without one are folded under "No style yet").
      ['Fenn', 'Yuriko, the Tiger’s Shadow', 'Yuriko', [20, 10, 60, 10], 3],
      ['Fenn', 'Yuriko, the Tiger’s Shadow', '', [30, 0, 60, 10], null],
      ['Tobi', 'Kess, Dissident Mage', 'Kess', null, null],
    ],
    [
      [['tobin:1', 'isolde:2', 'fenn:3'], 0],
      [['tobin:1', 'wren:0'], 1],
      [['tobi:5', 'isolde:2', 'fenn:4'], 0],
      [['fenn:3', 'wren:0'], 0],
    ]
  )
  // The second Tobin.
  const second = made.find(record => record.id === 'players/tobi') as { name: string }
  second.name = 'Tobin'
  return made
})()

const notice = (page: Page) => page.getByRole('dialog').filter({ hasText: 'merge them from their page' })
const flow = (page: Page) => page.getByRole('region', { name: /^(Merge|Maybe the same (player|deck))$/ })
const rankRows = (page: Page) => page.locator('.ranks .rank')

/** Chronicle, after Atlas (where the group opens) mentioned Fenn's two Yurikos. */
async function inChronicle(page: Page) {
  await groupWith(page, group)
  await notice(page).getByRole('button', { name: 'Close' }).click()
  await openTab(page, 'Chronicle')
}

test('the notice mentions the two Tobins once; Check shows them side by side, and Merge for good makes one', async ({ browser }) => {
  const page = await phone(browser)
  await inChronicle(page)
  await expect(notice(page)).toContainText('Two players are called Tobin.')
  await expect(notice(page).getByRole('switch', { name: 'Mention possible duplicates' })).toHaveAttribute('aria-checked', 'true')
  await notice(page).getByRole('button', { name: 'Check' }).click()

  await expect(flow(page).getByRole('heading', { name: 'Maybe the same player' })).toBeVisible()
  await expect(flow(page).locator('.side')).toHaveText([/Tobin\s*1 game · 1 deck/, /Tobin\s*2 games · 1 deck/])
  // The one with more games stays at first; either may, since neither uses the app.
  await expect(flow(page).locator('.choose').filter({ hasText: '2 games' })).toHaveAttribute('aria-pressed', 'true')
  await expect(flow(page).getByText('This can’t be undone, on any phone.')).toBeVisible()
  await expectNoPageOverflow(page)
  await flow(page).getByRole('button', { name: 'Merge for good' }).click()

  await expect(flow(page)).toHaveCount(0)
  await expect(rankRows(page).filter({ hasText: 'Tobin' })).toHaveCount(1)
  await expect(rankRows(page).filter({ hasText: 'Tobin' })).toContainText('2 of 3')

  // Mentioned once: not again on the next visit.
  await openTab(page, 'Atlas')
  await expect(page.getByText('6 decks')).toBeVisible()
  await expect(notice(page)).toHaveCount(0)
  await openTab(page, 'Chronicle')
  await expect(rankRows(page).first()).toBeVisible()
  await expect(notice(page)).toHaveCount(0)
})

test('the notice’s switch turns it off on this phone, and Display turns it back on', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, group)
  await expect(notice(page)).toContainText('Fenn has two decks with Yuriko, the Tiger’s Shadow.')
  // The look of the app's other dialogs (et-34): Check in the app's blue, and Settings' switch.
  expect(await notice(page).getByRole('button', { name: 'Check' }).evaluate(button => getComputedStyle(button).backgroundColor)).toBe('rgb(134, 208, 238)')
  const inNotice = notice(page).getByRole('switch', { name: 'Mention possible duplicates' })
  await expect(inNotice).toHaveAttribute('aria-checked', 'true')
  await inNotice.click()
  await expect(inNotice).toHaveAttribute('aria-checked', 'false')
  await notice(page).getByRole('button', { name: 'Close' }).click()
  // The two Tobins aren't mentioned either.
  await openTab(page, 'Chronicle')
  await expect(rankRows(page).first()).toBeVisible()
  await expect(notice(page)).toHaveCount(0)

  await openSettings(page)
  await openTopic(page, 'Display')
  const mention = page.getByRole('switch', { name: 'Mention possible duplicates' })
  await expect(mention).toHaveAttribute('aria-checked', 'false')
  await mention.click()
  await openTab(page, 'Chronicle')
  await expect(notice(page)).toContainText('Two players are called Tobin.')
})

test('a player’s page offers the merge: those who played together can’t be picked, and back goes one step at a time', async ({ browser }) => {
  const page = await phone(browser)
  await inChronicle(page)
  await notice(page).getByRole('button', { name: 'Close' }).click()
  await page.locator('[data-player="players/tobi"]').click()
  await page.getByRole('button', { name: 'Merge', exact: true }).click()

  await expect(flow(page).getByRole('heading', { name: 'Merge Tobin' })).toBeVisible()
  const pick = (name: string) => flow(page).locator('.pick').filter({ has: page.locator('b', { hasText: name }) })
  await expect(pick('Tobin')).toBeEnabled()
  await expect(pick('Isolde')).toBeDisabled()
  await expect(pick('Isolde')).toContainText('Played together')
  await expect(pick('Fenn')).toBeDisabled()
  await expect(pick('Wren')).toBeEnabled()

  await pick('Wren').click()
  await expect(flow(page).getByRole('heading', { name: 'Maybe the same player' })).toBeVisible()
  // Android's back button: to the pick, then closed, on the player's page.
  await page.goBack()
  await expect(flow(page).getByRole('heading', { name: 'Merge Tobin' })).toBeVisible()
  await page.goBack()
  await expect(flow(page)).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Player' }).getByRole('heading', { name: 'Tobin' })).toBeVisible()
})

test('after Merge for good on a player’s page, the page of the one that stays; a second tap meanwhile does nothing (E2-1)', async ({ browser }) => {
  const page = await phone(browser)
  await inChronicle(page)
  await notice(page).getByRole('button', { name: 'Close' }).click()
  // The Tobin with 1 game, merged into the one with 2, which stays.
  await page.locator('[data-player="players/tobi"]').click()
  await page.getByRole('button', { name: 'Merge', exact: true }).click()
  await flow(page).locator('.pick').filter({ has: page.locator('b', { hasText: 'Tobin' }) }).click()
  const merge = flow(page).getByRole('button', { name: 'Merge for good' })
  const { x, y, width, height } = (await merge.boundingBox())!
  await merge.click()
  // The finger again on the same spot, as a quick second tap: it lands on the merge, now done, and not on the page that comes next.
  await page.waitForTimeout(250)
  await page.mouse.click(x + width / 2, y + height / 2)
  await expect(flow(page)).toHaveCount(0)
  const player = page.getByRole('region', { name: 'Player' })
  await expect(player.getByRole('heading', { name: 'Tobin' })).toBeVisible()
  await expect(player).toContainText('2 of 3')
  await expect(page.getByRole('region', { name: 'Deck', exact: true })).toHaveCount(0)
  // One step back is Chronicle's ranking, with one Tobin.
  await player.getByRole('button', { name: 'Back' }).click()
  await expect(rankRows(page).filter({ hasText: 'Tobin' })).toHaveCount(1)
})

test('two fingers on “Merge for good” and “Keep both” at once: at most one acts, and a tap then merges once (et-37)', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  const page = await phone(browser)
  await inChronicle(page)
  await notice(page).getByRole('button', { name: 'Close' }).click()
  await page.locator('[data-player="players/tobi"]').click()
  await page.getByRole('button', { name: 'Merge', exact: true }).click()
  await flow(page).locator('.pick').filter({ has: page.locator('b', { hasText: 'Tobin' }) }).click()
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const finger = async (name: string, id: number) => {
    const box = (await flow(page).getByRole('button', { name }).boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id }
  }
  const both = [await finger('Merge for good', 1), await finger('Keep both', 2)]
  await touch('touchStart', both.slice(0, 1))
  await touch('touchStart', both)
  await touch('touchEnd', both.slice(1))
  await touch('touchEnd', both.slice(0, 1))
  await page.waitForTimeout(800)
  // Still asking, merged, or closed by Keep both; never a page beside it. Then one tap merges, if nothing did.
  await expect(page.getByRole('region', { name: 'Deck', exact: true })).toHaveCount(0)
  const player = page.getByRole('region', { name: 'Player' })
  if (!(await flow(page).count()) && !(await player.getByText('2 of 3').count())) {
    await page.getByRole('button', { name: 'Merge', exact: true }).tap()
    await flow(page).locator('.pick').filter({ has: page.locator('b', { hasText: 'Tobin' }) }).tap()
  }
  if (await flow(page).count()) await flow(page).getByRole('button', { name: 'Merge for good' }).tap()
  await expect(flow(page)).toHaveCount(0)
  await expect(player).toContainText('2 of 3')
  await player.getByRole('button', { name: 'Back' }).click()
  await expect(rankRows(page).filter({ hasText: 'Tobin' })).toHaveCount(1)
  await expect(rankRows(page).filter({ hasText: 'Tobin' })).toContainText('2 of 3')
})

test('one finger on “Merge for good”, touch only, as soon as the two show: it merges once (R2-8, et-38)', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Touch without mouse events needs the Chromium debugging protocol')
  const page = await phone(browser)
  await inChronicle(page)
  await notice(page).getByRole('button', { name: 'Close' }).click()
  await page.locator('[data-player="players/tobi"]').click()
  await page.getByRole('button', { name: 'Merge', exact: true }).click()
  // Touch events only, as the night tester's DevTools taps (Input.dispatchTouchEvent, 60 ms down): the browser makes the click from them,
  // nothing sends mouse events. The finger lands as soon as the two show.
  const client = await page.context().newCDPSession(page)
  await flow(page).locator('.pick').filter({ has: page.locator('b', { hasText: 'Tobin' }) }).click()
  const box = (await flow(page).getByRole('button', { name: 'Merge for good' }).boundingBox())!
  const finger = [{ x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 }]
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: finger })
  await page.waitForTimeout(60)
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect(flow(page)).toHaveCount(0)
  const player = page.getByRole('region', { name: 'Player' })
  await expect(player.getByRole('heading', { name: 'Tobin' })).toBeVisible()
  await expect(player).toContainText('2 of 3')
  await player.getByRole('button', { name: 'Back' }).click()
  await expect(rankRows(page).filter({ hasText: 'Tobin' })).toHaveCount(1)
})

test('a deck merges from “Change the deck”, only with decks of the same commander, and its page then shows the kept one', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, group)
  await notice(page).getByRole('button', { name: 'Close' }).click()
  await expect(page.getByText('6 decks')).toBeVisible()
  await page.locator('[data-deck="decks/4"]').click()
  await page.getByRole('button', { name: 'Change the deck' }).click()
  await page.getByRole('button', { name: 'Merge', exact: true }).click()

  // Its short name, as elsewhere, not "Yuriko, the Tiger’s Shadow" (P14, et-39).
  await expect(flow(page).getByRole('heading', { name: 'Merge Yuriko', exact: true })).toBeVisible()
  await expect(flow(page).locator('.pick')).toHaveCount(1)
  await flow(page).locator('.pick').click()
  await expect(flow(page).getByRole('heading', { name: 'Maybe the same deck' })).toBeVisible()
  await expect(flow(page).getByText('Fenn’s Yuriko with 2 games stays as it is.', { exact: false })).toBeVisible()
  await flow(page).getByRole('button', { name: 'Merge for good' }).click()

  await expect(page.getByRole('status').filter({ hasText: 'Merged' })).toBeVisible()
  const deckPage = page.getByRole('region', { name: 'Deck', exact: true })
  await expect(deckPage.getByRole('heading', { name: 'Yuriko' })).toBeVisible()
  await expect(deckPage).toContainText('Bracket 3')
  await deckPage.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByText('5 decks')).toBeVisible()
})
