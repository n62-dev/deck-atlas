import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EXIT_WINDOW, guardBack } from './back-button'
import { closeOnBack } from './close-on-back'

/** A browser's history, small: entries with a state and an address, and the back button. It starts on the last of `start`. */
function fakeBrowser(start: string[]) {
  const window = new EventTarget()
  const entries = start.map(url => ({ state: null as unknown, url }))
  let index = entries.length - 1
  const at = () => new URL(entries[index].url, 'https://atlas.example')
  const browser = {
    left: false,
    get entries() {
      return entries.slice(0, index + 1).map(entry => entry.url)
    },
    tap: () => window.dispatchEvent(new Event('pointerup')),
    /** The back button: one entry back, or out of the app from the first. */
    back() {
      if (index === 0) return void (browser.left = true)
      index--
      window.dispatchEvent(new Event('popstate'))
    },
    /** A link with a # opened in the same tab. */
    openHash(hash: string) {
      entries.splice(index + 1, Infinity, { state: null, url: at().pathname + hash })
      index++
      window.dispatchEvent(new Event('popstate'))
    },
  }
  // Node's EventTarget doesn't remove a listener that was added with `true` for capture; browsers do.
  type Listen = [type: string, listener: EventListener, capture?: boolean]
  const options = (capture?: boolean) => ({ capture: capture === true })
  vi.stubGlobal('addEventListener', (...[type, listener, capture]: Listen) => window.addEventListener(type, listener, options(capture)))
  vi.stubGlobal('removeEventListener', (...[type, listener, capture]: Listen) => window.removeEventListener(type, listener, options(capture)))
  vi.stubGlobal('location', {
    get pathname() { return at().pathname },
    get search() { return at().search },
    get hash() { return at().hash },
  })
  vi.stubGlobal('history', {
    get state() { return entries[index].state },
    pushState(state: unknown, _: string, url: string) {
      entries.splice(index + 1, Infinity, { state, url })
      index++
    },
    back: () => browser.back(),
  })
  return browser
}

describe('the back button', () => {
  let home: boolean
  let hint: boolean
  const goBack = vi.fn(() => (home = true))
  let stop: () => void

  beforeEach(() => {
    vi.useFakeTimers()
    home = false
    hint = false
    goBack.mockClear()
  })
  afterEach(() => {
    stop()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
  const start = (...urls: string[]) => {
    const browser = fakeBrowser(urls.length > 0 ? urls : ['/app/'])
    stop = guardBack({ atHome: () => home, goBack, showExitHint: shown => (hint = shown) })
    return browser
  }

  it('adds its entry only after a tap, once, and without the #', () => {
    const browser = start('/app/?x=1#join=key')
    expect(browser.entries).toHaveLength(1)
    browser.tap()
    browser.tap()
    expect(browser.entries).toEqual(['/app/?x=1#join=key', '/app/?x=1'])
  })

  it('goes back one screen and stays in the app', () => {
    const browser = start()
    browser.tap()
    browser.back()
    expect(goBack).toHaveBeenCalledOnce()
    expect(browser.entries).toHaveLength(2)
    expect(hint).toBe(false)
  })

  it('closes the newest overlay first', () => {
    const browser = start()
    browser.tap()
    const closed: string[] = []
    const stops = ['first', 'second'].map(name => closeOnBack(() => closed.push(name)))
    browser.back()
    expect(closed).toEqual(['second'])
    expect(goBack).not.toHaveBeenCalled()
    expect(browser.entries).toHaveLength(2)
    stops.forEach(stop => stop())
    browser.back()
    expect(goBack).toHaveBeenCalledOnce()
  })

  it('asks at home, and a second press within the time leaves', () => {
    home = true
    const browser = start()
    browser.tap()
    browser.back()
    expect(hint).toBe(true)
    expect(goBack).not.toHaveBeenCalled()
    browser.back()
    expect(browser.left).toBe(true)
  })

  it('leaves on the second press also when the tab has more of the app behind it', () => {
    home = true
    // The app was open in this tab before.
    const browser = start('/app/', '/app/')
    browser.tap()
    browser.back()
    expect(hint).toBe(true)
    browser.back()
    expect(browser.left).toBe(true)
  })

  it('asks again once the time is over, or after a tap', () => {
    home = true
    const browser = start()
    browser.tap()
    browser.back()
    vi.advanceTimersByTime(EXIT_WINDOW)
    expect(hint).toBe(false)
    browser.back()
    expect(hint).toBe(true)
    browser.tap()
    expect(hint).toBe(false)
    browser.back()
    expect(hint).toBe(true)
    expect(browser.left).toBe(false)
  })

  it('does nothing more once stopped', () => {
    const browser = start()
    browser.tap()
    stop()
    browser.back()
    expect(goBack).not.toHaveBeenCalled()
    browser.tap()
    expect(browser.entries).toHaveLength(1)
  })

  it('takes a link with a # for no back press', () => {
    const browser = start()
    browser.tap()
    browser.openHash('#join=key')
    expect(goBack).not.toHaveBeenCalled()
    expect(hint).toBe(false)
  })
})

describe('the back button in Chrome', () => {
  /** Chrome's CloseWatchers, small: back goes to the newest that is open, if any; otherwise to the history. */
  const watchers: { onclose: (() => void) | null; open: boolean }[] = []
  class FakeWatcher {
    onclose: (() => void) | null = null
    open = true
    constructor() {
      watchers.push(this)
    }
    destroy() {
      this.open = false
    }
  }
  let home: boolean
  let hint: boolean
  const goBack = vi.fn()
  let stop: () => void
  let browser: ReturnType<typeof fakeBrowser>

  beforeEach(() => {
    vi.useFakeTimers()
    watchers.length = 0
    home = false
    hint = false
    goBack.mockReset()
    browser = fakeBrowser(['/app/'])
    vi.stubGlobal('CloseWatcher', FakeWatcher)
    stop = guardBack({ atHome: () => home, goBack, showExitHint: shown => (hint = shown) })
  })
  afterEach(() => {
    stop()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
  /** Back, without a tap before it. */
  function back() {
    const watcher = watchers.findLast(watcher => watcher.open)
    if (!watcher) return browser.back()
    watcher.open = false
    watcher.onclose?.()
  }

  it('goes one step per press, also with no tap between presses', () => {
    browser.tap()
    goBack.mockImplementationOnce(() => {}).mockImplementationOnce(() => (home = true))
    back()
    back()
    expect(goBack).toHaveBeenCalledTimes(2)
    expect(hint).toBe(false)
    back()
    expect(hint).toBe(true)
    expect(browser.left).toBe(false)
    // The history wasn't touched, but its guard waits for the press that leaves.
    expect(browser.entries).toHaveLength(2)
    back()
    expect(browser.left).toBe(true)
  })

  it('works from the start, before any tap', () => {
    home = true
    back()
    expect(hint).toBe(true)
    vi.advanceTimersByTime(EXIT_WINDOW)
    expect(hint).toBe(false)
    back()
    expect(hint).toBe(true)
    expect(browser.left).toBe(false)
  })

  it('closes the newest card or overlay first', () => {
    const closed: string[] = []
    const stops = ['overlay', 'card'].map(name => closeOnBack(() => closed.push(name)))
    back()
    expect(closed).toEqual(['card'])
    stops[1]()
    back()
    expect(closed).toEqual(['card', 'overlay'])
    stops[0]()
    back()
    expect(goBack).toHaveBeenCalledOnce()
  })

  it('keeps one watcher open, and none once stopped', () => {
    browser.tap()
    browser.tap()
    back()
    expect(watchers.filter(watcher => watcher.open)).toHaveLength(1)
    stop()
    expect(watchers.filter(watcher => watcher.open)).toHaveLength(0)
  })
})
