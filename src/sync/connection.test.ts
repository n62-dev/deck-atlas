import { expect, it } from 'vitest'
import page from '../../index.html?raw'
import { RELAYS } from './connection'

it('may reach exactly the relays it uses', () => {
  const allowed = page.match(/connect-src ([^;]+);/)![1].split(' ')
  expect(allowed.filter(source => source.startsWith('wss:'))).toEqual(RELAYS)
})
