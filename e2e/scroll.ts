import { expect, type Locator, type Page } from '@playwright/test'

/** Pages that scroll inside themselves (et-40, et-44): what `e2e/page-scroll.spec.ts` and `e2e/scroll-leftovers.spec.ts` share. */
export const SIZES = [{ width: 412, height: 915 }, { width: 412, height: 840 }, { width: 390, height: 844 }, { width: 360, height: 640 }]
/** Less than this is "nearly fits": such a page must not scroll. */
export const NEARLY = 40

export interface Inner {
  name: string
  open: (page: Page) => Promise<void>
  close: (page: Page) => Promise<void>
  /** The box that scrolls, Back, the title, and the main button if the page has one. */
  scroller: (page: Page) => Locator
  keep: (page: Page) => Locator[]
  /** The sizes ("412 x 915") at which it must not scroll at all (et-44's scroll leftovers). */
  fitsAt?: string[]
  /** Open for typing: with the keyboard up it scrolls anyway, so it may scroll by a little. */
  typing?: boolean
}

/**
 * What scrolling finds wrong: the app itself scrolling (as home since et-27), a page that scrolls only a little, or Back, the title or the
 * main button out of view or covered once scrolled.
 */
export async function scrollProblems(page: Page, inner: Inner, size: string): Promise<string[]> {
  const scroller = inner.scroller(page)
  await expect(scroller).toBeVisible()
  const problems: string[] = []
  await page.evaluate(() => scrollTo(0, 400))
  const app = await page.evaluate(() => ({ y: scrollY, over: document.scrollingElement!.scrollHeight - innerHeight }))
  if (app.y !== 0 || app.over > 0) problems.push(`the app itself scrolls on ${inner.name} at ${size}`)
  const over = await scroller.evaluate(box => box.scrollHeight - box.clientHeight)
  if (over <= 0) return problems
  if (inner.fitsAt?.includes(size)) problems.push(`${inner.name} at ${size} scrolls by ${over} px`)
  if (over < NEARLY && !inner.typing) return [...problems, `${inner.name} at ${size} scrolls by only ${over} px`]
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
