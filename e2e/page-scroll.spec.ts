import { expect, type Locator, type Page } from '@playwright/test'
import { FRIDAY, groupWith, records } from './atlas-group.js'
import { resize, wideFont } from './fit.js'
import { openGroup, openTab, phone, test } from './phones.js'

/*
 * Pages that scroll inside themselves (et-40, Norman on the FP6: "the content would fit, or barely, and then you are allowed to scroll, but
 * scrolling makes it worse"). A page whose content fits, or nearly, doesn't scroll at all; one that must keeps Back and its title at the top
 * and its main button (Add the deck, Save, Set) at the bottom, also scrolled to the middle or the end. Scrolled from a script: WebKit in
 * Playwright has no mouse wheel. In CI's wide font, so that what fits there fits on the phones too.
 */

const SIZES = [{ width: 412, height: 915 }, { width: 390, height: 844 }, { width: 360, height: 640 }]
/** Less than this is "nearly fits": such a page must not scroll. */
const NEARLY = 40

interface Inner {
  name: string
  open: (page: Page) => Promise<void>
  close: (page: Page) => Promise<void>
  /** The box that scrolls, Back, the title, and the main button if the page has one. */
  scroller: (page: Page) => Locator
  keep: (page: Page) => Locator[]
}

const form = (page: Page) => page.getByRole('region', { name: /^(New deck|Change the deck)$/ })
const style = (page: Page) => page.getByRole('region', { name: 'Style' })
const deckPage = (page: Page) => page.getByRole('region', { name: 'Deck', exact: true })
const merge = (page: Page) => page.locator('.merge-flow')
const top = (scope: Locator) => [scope.locator('.top .back'), scope.locator('.top h2')]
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
      await form(page).getByRole('button', { name: 'Deck', exact: true }).click()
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
      await style(page).getByRole('button', { name: 'Deck', exact: true }).click()
      await form(page).getByRole('button', { name: 'Deck', exact: true }).click()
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
      await form(page).getByRole('button', { name: 'Deck', exact: true }).click()
      await deckPage(page).getByRole('button', { name: 'Back' }).click()
    },
    scroller: merge,
    keep: page => top(merge(page)),
  },
]

/**
 * What scrolling finds wrong: the app itself scrolling (as home since et-27), a page that scrolls only a little, or Back, the title or the
 * main button out of view or covered once scrolled.
 */
async function scrollProblems(page: Page, inner: Inner, size: string): Promise<string[]> {
  const scroller = inner.scroller(page)
  await expect(scroller).toBeVisible()
  const problems: string[] = []
  await page.evaluate(() => scrollTo(0, 400))
  const app = await page.evaluate(() => ({ y: scrollY, over: document.scrollingElement!.scrollHeight - innerHeight }))
  if (app.y !== 0 || app.over > 0) problems.push(`the app itself scrolls on ${inner.name} at ${size}`)
  const over = await scroller.evaluate(box => box.scrollHeight - box.clientHeight)
  if (over <= 0) return problems
  if (over < NEARLY) return [...problems, `${inner.name} at ${size} scrolls by only ${over} px`]
  for (const at of [0.5, 1]) {
    await scroller.evaluate((box, at) => (box.scrollTop = (box.scrollHeight - box.clientHeight) * at), at)
    await page.waitForTimeout(50)
    for (const kept of inner.keep(page)) {
      const shown = await kept.evaluate((element, box) => {
        const r = element.getBoundingClientRect(), area = box!.getBoundingClientRect()
        const inside = r.top >= area.top - 1 && r.bottom <= area.top + box!.clientTop + box!.clientHeight + 1
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
        return inside && !!hit && element.contains(hit)
      }, await scroller.elementHandle())
      if (!shown) problems.push(`${inner.name} at ${size}, scrolled to ${at * 100} %: "${(await kept.textContent())?.trim()}" is out of view`)
    }
  }
  await scroller.evaluate(box => (box.scrollTop = 0))
  return problems
}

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
  const settingsTop = [settings.locator('.page-top .back'), settings.locator('.page-top h1')]
  const pages: Inner[] = [
    {
      name: 'a player’s page',
      open: async page => {
        await openTab(page, 'Chronicle')
        await page.locator('[data-player="players/wren"]').first().click()
      },
      close: () => player.getByRole('button', { name: 'Back', exact: true }).click(),
      scroller: () => player,
      keep: () => [player.locator('.top .back'), player.locator('.top h2')],
    },
    ...['Battlefield', 'Display', 'About'].map((topic): Inner => ({
      name: `Settings › ${topic}`,
      open: async page => {
        await openTab(page, 'Settings')
        await page.getByRole('list', { name: 'Topics' }).getByRole('button', { name: topic }).click()
      },
      close: () => settings.locator('.page-top .back').click(),
      scroller: () => settings,
      keep: () => settingsTop,
    })),
    {
      name: 'the group’s page',
      open: openGroup,
      close: () => settings.locator('.page-top .back').click(),
      scroller: () => settings,
      keep: () => settingsTop,
    },
  ]
  const problems: string[] = []
  for (const size of SIZES) {
    await resize(page, size)
    for (const inner of pages) {
      await inner.open(page)
      // Settings' pages and Chronicle's lists may scroll by a little (not in this package); only Back and the title are checked there.
      const found = await scrollProblems(page, inner, `${size.width} x ${size.height}`)
      problems.push(...found.filter(problem => !problem.includes('scrolls by only')))
      await inner.close(page)
    }
  }
  expect(problems).toEqual([])
})
