import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EXIT_WINDOW, guardBack, type BackButton } from './back-button'
import { closeOnBack } from './close-on-back'

/** A browser's history, small: entries with a state and an address, and the back button. It starts on the last of `start`. */
function fakeBrowser(start: string[]) {
  const window = new EventTarget()
  const entries = start.map(url => ({ state: null as unknown, url }))
  let index = entries.length - 1
  const at = () => new URL(entries[index].url, 'https://atlas.example')
  /** To the entry `delta` away, or out of the app below the first. */
  const traverse = (delta: number) => {
    if (index + delta < 0) return void (browser.left = true)
    index += delta
    window.dispatchEvent(new Event('popstate'))
  }
  const browser = {
    left: false,
    /** How many entries the app added. */
    pushed: 0,
    /** The entries up to the one the browser is on. */
    get entries() {
      return entries.slice(0, index + 1).map(entry => entry.url)
    },
    /** The levels of those entries, as the app stored them. */
    get levels() {
      return entries.slice(0, index + 1).map(entry => (entry.state as { level?: number } | null)?.level ?? 0)
    },
    tap: () => window.dispatchEvent(new Event('pointerup')),
    /** The back button, or Safari's swipe back. */
    back: () => traverse(-1),
    forward: () => traverse(1),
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
      browser.pushed++
    },
    // A page's own steps arrive later, as in a browser.
    go: (delta: number) => queueMicrotask(() => traverse(delta)),
    back: () => traverse(-1),
  })
  return browser
}

/** Lets the microtasks run: Svelte's updates, the app's steps in the history and their arrival. */
async function settle() {
  for (let i = 0; i < 10; i++) await Promise.resolve()
}

describe('the back button outside Chrome: one history entry per level', () => {
  /** The app's screens above home, as App.svelte counts them. */
  let levels: number
  let hint: boolean
  let button: BackButton
  let browser: ReturnType<typeof fakeBrowser>
  /** As App.svelte: its levels arrive after the change, in Svelte's update. */
  const report = () => queueMicrotask(() => button.follow(levels))
  const goBack = vi.fn(() => {
    levels--
    report()
  })

  beforeEach(() => {
    vi.useFakeTimers()
    levels = 0
    hint = false
    goBack.mockClear()
  })
  afterEach(() => {
    button.stop()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
  async function start(...urls: string[]) {
    browser = fakeBrowser(urls.length > 0 ? urls : ['/app/'])
    button = guardBack({ atHome: () => levels === 0, goBack, showExitHint: shown => (hint = shown) })
    report()
    await settle()
  }
  /** A tap that opens `count` levels, or with a negative count goes back as many in the app (its own Back, home from deep inside). */
  async function tapTo(count: number) {
    browser.tap()
    levels += count
    report()
    await settle()
  }

  it("adds nothing before the first tap, then home's entry, without the #", async () => {
    await start('/app/?x=1#join=key')
    expect(browser.entries).toHaveLength(1)
    await tapTo(0)
    await tapTo(0)
    expect(browser.entries).toEqual(['/app/?x=1#join=key', '/app/?x=1'])
  })

  it('adds an entry for each level opened, on the tap', async () => {
    await start()
    await tapTo(1)
    expect(browser.levels).toEqual([0, 1, 2])
    await tapTo(2)
    expect(browser.levels).toEqual([0, 1, 2, 3, 4])
  })

  it('goes one level per press and adds nothing', async () => {
    await start()
    await tapTo(3)
    const pushed = browser.pushed
    for (const left of [2, 1, 0]) {
      browser.back()
      await settle()
      expect(levels).toBe(left)
      expect(browser.levels).toHaveLength(2 + left)
    }
    expect(goBack).toHaveBeenCalledTimes(3)
    expect(browser.pushed).toBe(pushed)
    expect(hint).toBe(false)
  })

  it("steps the history back with the app's own way back, which is no press", async () => {
    await start()
    await tapTo(4)
    await tapTo(-1)
    expect(browser.levels).toEqual([0, 1, 2, 3, 4])
    // From deep inside straight home (the tab bar, Discard).
    await tapTo(-3)
    expect(browser.levels).toEqual([0, 1])
    expect(goBack).not.toHaveBeenCalled()
    expect(hint).toBe(false)
    browser.back()
    expect(hint).toBe(true)
  })

  it('takes overlays and cards as levels, and closes the newest first', async () => {
    await start()
    await tapTo(1)
    const closed: string[] = []
    const layer = (name: string) => {
      const stop = closeOnBack(() => (closed.push(name), stop()))
      return stop
    }
    browser.tap()
    const overlay = layer('overlay')
    layer('card')
    await settle()
    expect(browser.levels).toEqual([0, 1, 2, 3, 4])
    browser.back()
    await settle()
    expect(closed).toEqual(['card'])
    expect(browser.levels).toEqual([0, 1, 2, 3])
    // Closed by a tap beside it: the history follows, and that is no press.
    browser.tap()
    overlay()
    await settle()
    expect(browser.levels).toEqual([0, 1, 2])
    expect(closed).toEqual(['card'])
    expect(goBack).not.toHaveBeenCalled()
  })

  it('asks at home, and a second press within the time leaves', async () => {
    await start()
    await tapTo(0)
    browser.back()
    expect(hint).toBe(true)
    expect(goBack).not.toHaveBeenCalled()
    browser.back()
    expect(browser.left).toBe(true)
  })

  it('leaves on the second press also when the tab has more of the app behind it', async () => {
    // The app was open in this tab before.
    await start('/app/', '/app/')
    await tapTo(0)
    browser.back()
    expect(hint).toBe(true)
    browser.back()
    await settle()
    expect(browser.left).toBe(true)
  })

  it("asks again once the time is over, or after a tap, and home's entry comes back", async () => {
    await start()
    await tapTo(0)
    browser.back()
    vi.advanceTimersByTime(EXIT_WINDOW)
    await settle()
    expect(hint).toBe(false)
    expect(browser.levels).toEqual([0, 1])
    browser.back()
    expect(hint).toBe(true)
    await tapTo(0)
    expect(hint).toBe(false)
    expect(browser.levels).toEqual([0, 1])
    browser.back()
    expect(hint).toBe(true)
    expect(browser.left).toBe(false)
  })

  it('stays above the entries of a load before, after a reload', async () => {
    browser = fakeBrowser(['/app/'])
    history.pushState({ level: 1 }, '', '/app/')
    history.pushState({ level: 2 }, '', '/app/')
    button = guardBack({ atHome: () => levels === 0, goBack, showExitHint: shown => (hint = shown) })
    await tapTo(1)
    expect(browser.levels).toEqual([0, 1, 2, 3, 4])
    browser.back()
    await settle()
    browser.back()
    expect(hint).toBe(true)
    // On out, past the entries of the load before.
    browser.back()
    expect(browser.left).toBe(true)
  })

  it('takes a step forward for no press, and goes back to where the app is', async () => {
    await start()
    await tapTo(2)
    await tapTo(-1)
    browser.forward()
    await settle()
    expect(goBack).not.toHaveBeenCalled()
    expect(browser.levels).toEqual([0, 1, 2])
  })

  it('takes a link with a # for no back press', async () => {
    await start()
    await tapTo(1)
    browser.openHash('#join=key')
    await settle()
    expect(goBack).not.toHaveBeenCalled()
    expect(hint).toBe(false)
  })

  it('does nothing more once stopped', async () => {
    await start()
    await tapTo(1)
    browser.tap()
    levels++
    report()
    button.stop()
    await settle()
    expect(browser.levels).toEqual([0, 1, 2])
    browser.back()
    expect(goBack).not.toHaveBeenCalled()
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
  let button: BackButton
  let browser: ReturnType<typeof fakeBrowser>

  beforeEach(() => {
    vi.useFakeTimers()
    watchers.length = 0
    home = false
    hint = false
    goBack.mockReset()
    browser = fakeBrowser(['/app/'])
    vi.stubGlobal('CloseWatcher', FakeWatcher)
    button = guardBack({ atHome: () => home, goBack, showExitHint: shown => (hint = shown) })
  })
  afterEach(() => {
    button.stop()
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
    button.stop()
    expect(watchers.filter(watcher => watcher.open)).toHaveLength(0)
  })

  it('keeps only its guard in the history, whatever opens', async () => {
    browser.tap()
    button.follow(3)
    const stopCard = closeOnBack(() => {})
    browser.tap()
    await settle()
    expect(browser.entries).toHaveLength(2)
    button.follow(0)
    stopCard()
    await settle()
    expect(browser.entries).toHaveLength(2)
  })
})
