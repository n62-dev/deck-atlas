import type { Entry, KnockOutHow } from '../../core/timeline'

const SIGNED = (n: number) => (n > 0 ? `+${n}` : `−${-n}`)

export const HOW: Record<KnockOutHow, string> = {
  life: '0 life',
  'commander-damage': 'commander damage',
  poison: 'poison',
  'empty-library': 'empty library',
  'gave-up': 'gave up',
  'card-effect': 'card effect',
  other: 'other',
}

/** A change in words, for the list in the menu. */
export function describe(entry: Entry, names: string[]): string {
  const who = (seat: number) => names[seat] ?? `Player ${seat + 1}`
  switch (entry.kind) {
    case 'life':
      return `${who(entry.seat)}: ${SIGNED(entry.delta)} life`
    case 'poison':
      return `${who(entry.seat)}: ${SIGNED(entry.delta)} poison`
    case 'commander-damage':
      return `${who(entry.seat)}: ${SIGNED(entry.delta)} commander damage from ${who(entry.from)}`
    case 'commander-tax':
      return `${who(entry.seat)}: ${SIGNED(entry.delta)} commander tax`
    case 'first':
      return `${who(entry.seat)} starts, ${entry.direction === 'clockwise' ? 'clockwise' : 'counterclockwise'}`
    case 'next-turn':
      return 'Turn ended'
    case 'knock-out':
      return `${who(entry.seat)} is out, ${HOW[entry.how]}`
    case 'back-in':
      return `${who(entry.seat)} is back in`
    case 'still-in':
      return `${who(entry.seat)} is still in`
  }
}
