import { describe, expect, it } from 'vitest'
import { inIphoneBrowser } from './pair-link'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; FP6) AppleWebKit/537.36 Chrome/159.0 Mobile Safari/537.36'

describe('where a joining link may be used', () => {
  it('is wrong in an iPhone’s browser, fine in its home-screen app and anywhere on Android', () => {
    expect(inIphoneBrowser(IPHONE, 5, false)).toBe(true)
    expect(inIphoneBrowser(IPHONE, 5, true)).toBe(false)
    expect(inIphoneBrowser(ANDROID, 5, false)).toBe(false)
  })

  it('takes an iPad that says it is a Mac for an Apple device too', () => {
    expect(inIphoneBrowser('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5, false)).toBe(true)
    expect(inIphoneBrowser('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0, false)).toBe(false)
  })
})
