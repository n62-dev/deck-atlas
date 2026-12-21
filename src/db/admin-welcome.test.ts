import { expect, it } from 'vitest'
import { adminWelcomed, forgetAdminWelcome, markAdminWelcomed } from './admin-welcome'

function store(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const map = new Map<string, string>()
  return { getItem: key => map.get(key) ?? null, setItem: (key, value) => void map.set(key, value), removeItem: key => void map.delete(key) }
}

it('is remembered for each group, and forgotten with it', () => {
  const storage = store()
  expect(adminWelcomed('a', storage)).toBe(false)
  markAdminWelcomed('a', storage)
  expect(adminWelcomed('a', storage)).toBe(true)
  expect(adminWelcomed('b', storage)).toBe(false)
  forgetAdminWelcome('a', storage)
  expect(adminWelcomed('a', storage)).toBe(false)
})
