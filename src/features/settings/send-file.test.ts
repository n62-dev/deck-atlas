import { expect, it } from 'vitest'
import { fileName } from './send-file'

it('names a group’s file after the app and the group', () => {
  expect(fileName('Friday table')).toBe('deck-atlas-friday-table')
  expect(fileName('  Café Noël’s pod! ')).toBe('deck-atlas-cafe-noel-s-pod')
  expect(fileName('Ψ')).toBe('deck-atlas')
  expect(fileName(null)).toBe('deck-atlas')
})
