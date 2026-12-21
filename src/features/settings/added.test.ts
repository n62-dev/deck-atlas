import { expect, it } from 'vitest'
import { addedText } from './added'

it('says one device was added, or several were', () => {
  expect(addedText(['Tobin'])).toBe('Tobin was added')
  expect(addedText(['Cleo, a server,'])).toBe('Cleo, a server, was added')
  expect(addedText(['Tobin', 'Wren'])).toBe('Tobin and Wren were added')
  expect(addedText(['Tobin', 'Wren', 'Isolde'])).toBe('Tobin, Wren and Isolde were added')
})
