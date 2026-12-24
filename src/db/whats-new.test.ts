import { expect, it } from 'vitest'
import { NEWS } from '../core/whats-new'
import { markNewsSeen, newsSeen } from './whats-new'

it('remembers the newest entry as seen', () => {
  const map = new Map<string, string>()
  const storage = { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => void map.set(key, value) }
  expect(newsSeen(storage)).toBeNull()
  markNewsSeen(storage)
  expect(newsSeen(storage)).toBe(NEWS[0].date)
})

it('goes on when the storage refuses to write', () => {
  expect(() => markNewsSeen({ setItem: () => { throw new Error('full') } })).not.toThrow()
})
