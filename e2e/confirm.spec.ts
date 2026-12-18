import { expect, type Locator, type Page } from '@playwright/test'
import { FRIDAY, groupWith, records } from './atlas-group.js'
import { startGame } from './helpers.js'
import { openGroup, phone, test } from './phones.js'

/*
 * "Are you sure?" in one look (et-36, the audit's P5): every question before something is done has its title, a line, then the safe choice
 * as the main button with the focus, and the action named for what it does: grey, or red (always filled, et-44) where it loses something or
 * can't be undone on any phone (Merge for good, Leave). See confirm.css.
 */

const deckPage = (page: Page) => page.getByRole('region', { name: 'Deck', exact: true })
const form = (page: Page) => page.getByRole('region', { name: 'Change the deck' })

/** The question `title` in `scope`: its two buttons in order, the safe one main and (unless a field has it) focused, the action's tone. */
async function expectOneLook(scope: Locator | Page, title: string, safe: string, action: string, tone: 'plain' | 'loses' | 'final', focused = true) {
  const box = scope.locator('.confirm', { hasText: title })
  await expect(box).toBeVisible()
  await expect(box.locator('.confirm-title')).toHaveText(title)
  await expect(box.locator('.confirm-line').first()).toBeVisible()
  const buttons = box.locator('.confirm-buttons').getByRole('button')
  await expect(buttons).toHaveText([safe, action])
  await expect(buttons.first()).toHaveClass(/\bprimary\b/)
  if (focused) await expect(buttons.first()).toBeFocused()
  await expect(buttons.last()).not.toHaveClass(/\bprimary\b/)
  // The kit's red, filled: dark red with white words (Norman, et-44).
  const fill = await buttons.last().evaluate(button => getComputedStyle(button).backgroundColor)
  expect(fill).toBe(tone === 'plain' ? 'rgb(49, 53, 59)' : 'rgb(180, 35, 31)')
  // The two side by side, the safe one first, equally wide: measured in the box's own frame, as the table's menu is turned.
  const [a, b] = await buttons.evaluateAll(both => both.map(button => ({ x: (button as HTMLElement).offsetLeft, y: (button as HTMLElement).offsetTop, width: (button as HTMLElement).offsetWidth })))
  expect(a.y).toBe(b.y)
  expect(a.x).toBeLessThan(b.x)
  expect(Math.abs(a.width - b.width)).toBeLessThanOrEqual(1)
  return buttons
}

test('a deck: delete, restore and delete for good ask in the one look', async ({ browser }) => {
  const page = await phone(browser)
  // Mira's own, since only the owner may delete it for good (et-49).
  await groupWith(page, FRIDAY, ['decks/5'])
  await page.locator('.deck', { hasText: 'Edgar' }).first().click()
  await deckPage(page).getByRole('button', { name: 'Change the deck' }).click()
  await form(page).getByRole('button', { name: 'Delete this deck' }).click()
  let buttons = await expectOneLook(form(page), 'Delete this deck?', 'Keep it', 'Delete', 'loses')
  // Enter on the focused button keeps it.
  await page.keyboard.press('Enter')
  await expect(form(page).locator('.confirm')).toHaveCount(0)
  await form(page).getByRole('button', { name: 'Delete this deck' }).click()
  await form(page).getByRole('button', { name: 'Delete', exact: true }).click()

  await page.locator('details.deleted summary').click()
  await page.locator('details.deleted .deck', { hasText: 'Edgar' }).click()
  await deckPage(page).getByRole('button', { name: 'Restore', exact: true }).click()
  buttons = await expectOneLook(deckPage(page), 'Restore this deck?', 'Cancel', 'Restore', 'plain')
  await buttons.first().click()
  await deckPage(page).getByRole('button', { name: 'Delete for good', exact: true }).click()
  await expectOneLook(deckPage(page), 'Delete this deck for good?', 'Keep it', 'Delete for good', 'loses')
})

test('merging two decks asks in the one look, with the red "Merge for good"', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, records(['Fenn'], [['Fenn', 'Yuriko, the Tiger’s Shadow', 'Yuriko', null, null], ['Fenn', 'Yuriko, the Tiger’s Shadow', 'Yuriko 2', null, null]], []))
  await page.getByRole('button', { name: 'Check' }).click()
  await expectOneLook(page.locator('.merge-flow'), 'Merge these two decks?', 'Keep both', 'Merge for good', 'final')
})

test('Leave and "Are you …?" ask in the one look: Cancel first and main, Leave red', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, records(['Wren', 'Tobin'], [], []).map(record => (record.id === 'players/tobin' ? { ...record, phones: { 'Tobin’s phone': true } } : record)))
  await openGroup(page)
  await page.getByRole('button', { name: 'Leave the group' }).click()
  const dialog = page.getByRole('dialog')
  // The field has the focus, to type the name.
  const buttons = await expectOneLook(page, 'Leave the group?', 'Cancel', 'Leave', 'final', false)
  await expect(dialog.getByRole('textbox')).toBeFocused()
  await expect(buttons.last()).toBeDisabled()
  await buttons.first().click()

  await page.getByRole('button', { name: 'Change your alias' }).click()
  await page.getByRole('list', { name: 'Names' }).getByRole('button').filter({ hasText: 'Tobin' }).click()
  await page.getByRole('button', { name: 'That’s me', exact: true }).click()
  await expectOneLook(page, 'Are you Tobin?', 'Cancel', 'Yes, that’s me', 'plain')
  // Enter on the focused Cancel takes nothing.
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('Start over and Discard in the table’s menu ask in the one look', async ({ page }) => {
  await startGame(page, 4)
  const menu = page.getByRole('dialog', { name: 'Menu' })
  for (const [item, title, action] of [['Start over', 'Start over?', 'Start over'], ['Discard game', 'Discard this game?', 'Discard']]) {
    await page.getByRole('button', { name: 'Menu' }).click()
    await menu.getByRole('button', { name: new RegExp(`^${item}`) }).click()
    await expectOneLook(menu, title, 'Keep playing', action, 'loses')
    await menu.getByRole('button', { name: 'Keep playing' }).click()
    await menu.getByRole('button', { name: 'Close' }).click()
  }
})
