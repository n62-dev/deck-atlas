import { expect, type Locator, type Page } from '@playwright/test'
import { FRIDAY, groupWith, records } from './atlas-group.js'
import { resize, wideFont } from './fit.js'
import { openGroup, openTab, phone, test } from './phones.js'
import { scrollProblems, SIZES, type Inner } from './scroll.js'

/*
 * Pages that scroll inside themselves (et-40, Norman on the FP6: "the content would fit, or barely, and then you are allowed to scroll, but
 * scrolling makes it worse"). A page whose content fits, or nearly, doesn't scroll at all; one that must keeps Back and its title at the top
 * and its main button (Add the deck, Save, Set) at the bottom, also scrolled to the middle or the end. Scrolled from a script: WebKit in
 * Playwright has no mouse wheel. In CI's wide font, so that what fits there fits on the phones too.
 */

const form = (page: Page) => page.getByRole('region', { name: /^(New deck|Change the deck)$/ })
const style = (page: Page) => page.getByRole('region', { name: 'Style' })
const deckPage = (page: Page) => page.getByRole('region', { name: 'Deck', exact: true })
const merge = (page: Page) => page.locator('.merge-flow')
const top = (scope: Locator) => [scope.locator('.top-bar .back'), scope.locator('.top-bar .title')]
const openKrenko = (page: Page) => page.locator('.deck', { hasText: 'Krenko' }).first().click()

const ATLAS: Inner[] = [
  {
    name: 'New deck',
    open: page => page.getByRole('button', { name: '+ Deck' }).click(),
    close: page => form(page).getByRole('button', { name: 'Cancel' }).click(),
    scroller: form,
    keep: page => [...top(form(page)), form(page).getByRole('button', { name: 'Add the deck' })],
  },
  {
    name: 'the deck page',
    open: openKrenko,
    close: page => deckPage(page).getByRole('button', { name: 'Back' }).click(),
    scroller: deckPage,
    keep: page => top(deckPage(page)),
  },
  {
    name: 'Change the deck',
    open: async page => {
      await openKrenko(page)
      await deckPage(page).getByRole('button', { name: 'Change the deck' }).click()
    },
    close: async page => {
      await form(page).getByRole('button', { name: 'Cancel', exact: true }).click()
      await deckPage(page).getByRole('button', { name: 'Back' }).click()
    },
    scroller: form,
    keep: page => [...top(form(page)), form(page).getByRole('button', { name: 'Save' })],
  },
  {
    name: 'the style',
    open: async page => {
      await openKrenko(page)
      await deckPage(page).getByRole('button', { name: 'Change the deck' }).click()
      await form(page).getByRole('button', { name: /^Change the style/ }).click()
    },
    close: async page => {
      await style(page).getByRole('button', { name: 'Back', exact: true }).click()
      await form(page).getByRole('button', { name: 'Cancel', exact: true }).click()
      await deckPage(page).getByRole('button', { name: 'Back' }).click()
    },
    scroller: style,
    keep: page => [...top(style(page)), style(page).getByRole('button', { name: 'Set' })],
  },
  {
    name: 'merging',
    open: async page => {
      await page.locator('.deck', { hasText: 'Atraxa' }).first().click()
      await deckPage(page).getByRole('button', { name: 'Change the deck' }).click()
      await form(page).getByRole('button', { name: 'Merge with another deck' }).click()
    },
    close: async page => {
      await merge(page).getByRole('button', { name: 'Back' }).click()
      await form(page).getByRole('button', { name: 'Cancel', exact: true }).click()
      await deckPage(page).getByRole('button', { name: 'Back' }).click()
    },
    scroller: merge,
    keep: page => top(merge(page)),
  },
]


test('Atlas’s pages don’t scroll when they nearly fit; where they must, Back, the title and the main button stay in view', async ({ browser }) => {
  test.setTimeout(120_000)
  const page = await phone(browser)
  await wideFont(page)
  await groupWith(page, FRIDAY.map(record => (record.id === 'decks/0'
    ? { ...record, deckUrl: 'https://moxfield.com/decks/krenko', description: 'Goblins go wide, then Krenko doubles them. Wins on turn six or seven when nobody answers him.' }
    : record)))
  const problems: string[] = []
  for (const size of SIZES) {
    await resize(page, size)
    for (const inner of ATLAS) {
      await inner.open(page)
      problems.push(...(await scrollProblems(page, inner, `${size.width} x ${size.height}`)))
      await inner.close(page)
    }
  }
  expect(problems).toEqual([])
})

test('Chronicle’s and Settings’ pages keep Back and the title at the top where they scroll', async ({ browser }) => {
  test.setTimeout(120_000)
  const page = await phone(browser)
  await wideFont(page)
  await groupWith(page, records(['Wren', 'Tobin', 'Isolde'], [
    ['Wren', 'Krenko, Mob Boss', 'Krenko', [60, 0, 0, 40], 3],
    ['Tobin', 'Kess, Dissident Mage', 'Kess', [0, 60, 30, 10], 4],
    ['Isolde', 'Korvold, Fae-Cursed King', 'Korvold', [5, 15, 40, 40], 4],
  ], Array.from({ length: 6 }, (_, i): [string[], number] => [['wren:0', 'tobin:1', 'isolde:2'], i % 3])))
  const player = page.getByRole('region', { name: 'Player' })
  const settings = page.locator('.settings-scroller')
  const settingsTop = [settings.locator('.top-bar .back'), settings.locator('.top-bar h2')]
  const pages: Inner[] = [
    {
      name: 'a player’s page',
      open: async page => {
        await openTab(page, 'Chronicle')
        await page.locator('[data-player="players/wren"]').first().click()
      },
      close: () => player.getByRole('button', { name: 'Back', exact: true }).click(),
      scroller: () => player,
      keep: () => [player.locator('.top-bar .back'), player.locator('.top-bar h2')],
    },
    ...['Battlefield', 'Display', 'About'].map((topic): Inner => ({
      name: `Settings › ${topic}`,
      open: async page => {
        await openTab(page, 'Settings')
        await page.getByRole('list', { name: 'Topics' }).getByRole('button', { name: topic }).click()
      },
      close: () => settings.locator('.top-bar .back').click(),
      scroller: () => settings,
      keep: () => settingsTop,
    })),
    {
      name: 'the group’s page',
      open: openGroup,
      close: () => settings.locator('.top-bar .back').click(),
      scroller: () => settings,
      keep: () => settingsTop,
    },
  ]
  const problems: string[] = []
  for (const size of SIZES) {
    await resize(page, size)
    for (const inner of pages) {
      await inner.open(page)
      problems.push(...(await scrollProblems(page, inner, `${size.width} x ${size.height}`)))
      await inner.close(page)
    }
  }
  expect(problems).toEqual([])
})
