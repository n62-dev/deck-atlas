import { describe, expect, it } from 'vitest'
import { linesFor, NEWS, unseenNews, type News } from './whats-new'

const news: News[] = [
  { date: '2027-02-01', lines: [{ text: 'New' }, { text: 'For the admin', admin: true }] },
  { date: '2027-01-01', lines: [{ text: 'Old' }] },
]

describe('what the window shows', () => {
  it('the newest entry on a phone that has not seen it, also when it skipped several', () => {
    expect(unseenNews('2027-01-01', false, news)).toEqual([{ text: 'New' }])
    expect(unseenNews(null, false, news)).toEqual([{ text: 'New' }])
  })
  it('the admin lines on the admin’s phone', () => {
    expect(unseenNews(null, true, news)?.map(line => line.text)).toEqual(['New', 'For the admin'])
  })
  it('nothing once seen, nor when an older build came back', () => {
    expect(unseenNews('2027-02-01', true, news)).toBeNull()
    expect(unseenNews('2027-03-01', true, news)).toBeNull()
  })
  it('nothing for the others when all lines are for the admin, and nothing without entries', () => {
    const forAdmin: News[] = [{ date: '2027-03-01', lines: [{ text: 'Admin', admin: true }] }, ...news]
    expect(unseenNews(null, false, forAdmin)).toBeNull()
    expect(unseenNews(null, true, forAdmin)).toHaveLength(1)
    expect(unseenNews(null, true, [])).toBeNull()
  })
})

// The kit's rule (docs/ui-kit.md, "News").
it('every entry is short, and the newest comes first', () => {
  const dates = NEWS.map(entry => entry.date)
  expect(dates).toEqual([...new Set(dates)].sort().reverse())
  for (const entry of NEWS) {
    expect(entry.date).toMatch(/^\d{4}-\d\d-\d\d$/)
    expect(linesFor(entry, false).length).toBeLessThanOrEqual(4)
    expect(entry.lines.filter(line => line.admin).length).toBeLessThanOrEqual(3)
    for (const { text } of entry.lines) {
      expect(text.split(' ').length, text).toBeLessThanOrEqual(8)
      expect(text).not.toMatch(/\.$/)
    }
  }
})
