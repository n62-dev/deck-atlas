import { expect, type Page } from '@playwright/test'
import { FRIDAY, groupWith } from './atlas-group.js'
import { openStart } from './helpers.js'
import { openGroup, openTab, openTopic, phone, test } from './phones.js'

/*
 * The design kit (et-44, docs/ui-kit.md): on a sample of screens every button, chip, field, icon button, switch and top bar measures as
 * the kit says, with one blue and red always filled. Read from the screen, so that a component's own CSS can't quietly differ.
 */

const BLUE = 'rgb(134, 208, 238)'
const ON_BLUE = 'rgb(11, 27, 34)'
const GREY = 'rgb(49, 53, 59)'
const RED = 'rgb(180, 35, 31)'

/** What doesn't follow the kit on the screen now, each as "kind: what". */
function offKit(page: Page): Promise<string[]> {
  return page.evaluate(([BLUE, ON_BLUE, GREY, RED]) => {
    const problems: string[] = []
    const shown = (element: Element) => (element as HTMLElement).checkVisibility() && element.getBoundingClientRect().width > 0
    const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].filter(shown)
    const name = (element: HTMLElement) => (element.getAttribute('aria-label') ?? element.textContent ?? '').trim().slice(0, 30)
    const near = (a: number, b: number) => Math.abs(a - b) < 0.6

    for (const button of all('.kit-button')) {
      const style = getComputedStyle(button)
      const kind = button.classList.contains('primary') ? 'main' : button.classList.contains('red') ? 'red' : button.classList.contains('quiet') ? 'quiet' : 'grey'
      const fill = { main: BLUE, red: RED, quiet: 'rgba(0, 0, 0, 0)', grey: GREY }[kind]
      const round = button.classList.contains('add') || button.classList.contains('pill') ? '99px' : '14px'
      if (button.offsetHeight < 48) problems.push(`button "${name(button)}": ${button.offsetHeight} px high`)
      if (style.borderTopLeftRadius !== round) problems.push(`button "${name(button)}": corners ${style.borderTopLeftRadius}`)
      if (style.backgroundColor !== fill) problems.push(`${kind} button "${name(button)}": ${style.backgroundColor}`)
      if (kind === 'main' && style.color !== ON_BLUE) problems.push(`main button "${name(button)}": text ${style.color}`)
      if (kind === 'quiet' && !style.boxShadow.includes(GREY)) problems.push(`quiet button "${name(button)}": no ring`)
      if (style.fontSize !== '15px') problems.push(`button "${name(button)}": ${style.fontSize}`)
    }
    for (const chip of all('.kit-chip')) {
      const style = getComputedStyle(chip)
      const drawn = chip.offsetHeight - parseFloat(style.borderTopWidth) - parseFloat(style.borderBottomWidth)
      if (!near(drawn, 40)) problems.push(`chip "${name(chip)}": drawn ${drawn} px high`)
      if (chip.offsetHeight < 48) problems.push(`chip "${name(chip)}": tap area ${chip.offsetHeight} px`)
      const pressed = chip.getAttribute('aria-pressed') === 'true'
      if (pressed && (style.backgroundColor !== BLUE || style.color !== ON_BLUE)) problems.push(`chosen chip "${name(chip)}" isn't blue`)
      if (chip.classList.contains('circle') && !near(chip.offsetWidth, chip.offsetHeight)) problems.push(`circle "${name(chip)}" is ${chip.offsetWidth} wide`)
      if (!chip.classList.contains('circle') && style.borderTopLeftRadius !== '14px 18px') problems.push(`chip "${name(chip)}": corners ${style.borderTopLeftRadius}`)
      if (style.fontSize !== '15px') problems.push(`chip "${name(chip)}": ${style.fontSize}`)
    }
    for (const field of all('.kit-field')) {
      const style = getComputedStyle(field)
      if (field.offsetHeight < 48) problems.push(`field "${name(field)}": ${field.offsetHeight} px high`)
      const short = field.classList.contains('short')
      if (short && !near(field.offsetHeight - 8, 40)) problems.push(`short field "${name(field)}": drawn ${field.offsetHeight - 8} px high`)
      if (style.borderTopLeftRadius !== (short ? '18px' : '14px') || style.borderTopWidth !== (short ? '4px' : '0px')) problems.push(`field "${name(field)}": corners or border`)
      if (style.fontSize !== '16px') problems.push(`field "${name(field)}": ${style.fontSize}`)
    }
    for (const icon of all('.kit-icon')) {
      const style = getComputedStyle(icon)
      if (icon.offsetWidth !== 48 || icon.offsetHeight !== 48 || style.borderTopLeftRadius !== '50%') problems.push(`icon "${name(icon)}" isn't a 48 px circle`)
      const svg = icon.querySelector('svg')!.getBoundingClientRect()
      if (!near(svg.width, 20)) problems.push(`icon "${name(icon)}": ${svg.width} px`)
    }
    for (const square of all('.kit-square')) {
      if (square.offsetWidth !== 48 || square.offsetHeight !== 48 || getComputedStyle(square).borderTopLeftRadius !== '14px') problems.push(`square "${name(square)}"`)
    }
    for (const segment of all('.kit-switch button')) {
      if (segment.offsetHeight !== 44) problems.push(`switch "${name(segment)}": ${segment.offsetHeight} px high`)
    }
    for (const link of all('.kit-link')) {
      if (getComputedStyle(link).color !== BLUE) problems.push(`link "${name(link)}" isn't blue`)
    }
    for (const bar of all('.top-bar')) {
      const back = bar.querySelector<HTMLElement>('.back')!
      const title = bar.querySelector('h2')
      if (getComputedStyle(back).color !== BLUE || !back.textContent!.match(/^(Back|Cancel)$/)) problems.push(`top bar: Back "${back.textContent}"`)
      if (title && getComputedStyle(title).fontSize !== '20px') problems.push(`top bar: title ${getComputedStyle(title).fontSize}`)
      // The icons always at the end of Back's line; the title beside Back on one line, or on a line of its own under it.
      const tools = bar.querySelector('.tools')
      const middle = (part: Element) => part.getBoundingClientRect().top + part.getBoundingClientRect().height / 2
      if (tools && Math.abs(middle(tools) - middle(back)) > 1) problems.push('top bar: the icons off Back’s line')
      const under = title && title.getBoundingClientRect().top > back.getBoundingClientRect().bottom - 1
      if (title && !under && title.getBoundingClientRect().height > 30) problems.push('top bar: the title beside Back on two lines')
    }
    return problems
  }, [BLUE, ON_BLUE, GREY, RED])
}

test('the kit measures the same on every screen', async ({ browser }) => {
  test.setTimeout(120_000)
  const page = await phone(browser)
  const problems: string[] = []
  // Once the screen has drawn its parts (CI counted Chronicle's before they were there), then measured.
  const look = async (screen: string, count: number) => {
    const parts = page.locator('.kit-button, .kit-chip, .kit-field, .kit-icon, .kit-switch, .top-bar').filter({ visible: true })
    await expect.poll(() => parts.count(), { message: screen }).toBeGreaterThanOrEqual(count)
    const found = await offKit(page)
    problems.push(...found.map(problem => `${screen}: ${problem}`))
  }
  await look('Settings without a group', 1)
  await groupWith(page, FRIDAY)
  await look('Atlas', 3)
  // The filter window (et-45): its chips (brackets as circles), icons and main button; then the chosen ones on the page.
  await page.getByRole('button', { name: 'Filter', exact: true }).click()
  await page.getByRole('dialog', { name: 'Filter' }).getByRole('button', { name: 'Tobin', exact: true }).click()
  await look('the filter window', 14)
  await page.getByRole('dialog', { name: 'Filter' }).getByRole('button', { name: /^Show/ }).click()
  await look('Atlas with a filter', 5)
  await page.getByRole('group', { name: 'Chosen filters' }).getByRole('button', { name: 'Clear', exact: true }).click()
  await page.getByRole('button', { name: '+ Deck' }).click()
  await look('New deck', 8)
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await page.locator('.deck', { hasText: 'Krenko' }).first().click()
  await look('a deck’s page', 2)
  await page.getByRole('button', { name: 'Change the deck' }).click()
  await page.getByRole('button', { name: 'Delete this deck' }).click()
  await look('Change the deck, asking', 8)
  await page.getByRole('button', { name: 'Keep it' }).click()
  await page.getByRole('button', { name: /^Change the style/ }).click()
  await look('the style', 3)

  await openTab(page, 'Chronicle')
  await look('Chronicle', 2)
  await page.getByRole('button', { name: 'Filter', exact: true }).click()
  await page.getByRole('dialog', { name: 'Filter' }).getByRole('button', { name: 'Table of 3', exact: true }).click()
  await look('Chronicle’s filter window', 5)
  await page.keyboard.press('Escape')
  await look('Chronicle with a filter', 4)
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Games' }).click()
  await page.getByRole('button', { name: / 1 game / }).first().click()
  await page.getByRole('button', { name: / won / }).first().click()
  await page.locator('[data-part="move"]').getByRole('button', { name: /^(Add|Change)$/ }).click()
  await look('a game, writing the winning move', 10)
  await page.locator('[data-part="move"]').getByRole('button', { name: 'Cancel' }).click()

  await openTab(page, 'Settings')
  await look('Settings', 1)
  await openGroup(page)
  await look('the group', 5)
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  for (const topic of ['Battlefield', 'Display']) {
    await openTopic(page, topic)
    await look(`Settings › ${topic}`, 3)
    await page.getByRole('button', { name: 'Back', exact: true }).click()
  }
  expect(problems).toEqual([])
})

test('the start screen has no top bar (Norman took it back): its type box goes to the New game window, which says Enter', async ({ browser }) => {
  const page = await phone(browser)
  await openStart(page, 4, null)
  const start = page.locator('.start')
  await expect(start.locator('.top-bar')).toHaveCount(0)
  expect(await offKit(page)).toEqual([])
  await start.locator('.game').click()
  const window = page.getByRole('dialog', { name: 'New game' })
  await expect(window).toBeVisible()
  await window.getByRole('button', { name: 'Enter', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible()
})

test('the type box on the start screen with another finger on a seat: at most one window, and the next taps work', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  const page = await phone(browser)
  await openStart(page, 4, null)
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const middle = async (selector: string, id: number) => {
    const box = (await page.locator(selector).first().boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id }
  }
  const fingers = [await middle('.start .game', 1), await middle('.start [data-seat="0"]', 2)]
  for (let down = 1; down <= fingers.length; down++) await touch('touchStart', fingers.slice(0, down))
  for (const lifted of fingers) await touch('touchEnd', [lifted])
  await page.waitForTimeout(300)
  // At most one window: the New game window or the seat's list, or none (a second finger may cancel the tap).
  expect(await page.getByRole('dialog').count()).toBeLessThanOrEqual(1)
  const window = page.getByRole('dialog', { name: 'New game' })
  if (await page.getByRole('dialog').count()) await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.locator('.start .game').click()
  await expect(window).toBeVisible()
  await window.getByRole('button', { name: 'Enter', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible()
})
