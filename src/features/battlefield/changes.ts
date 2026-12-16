import { limitsReached, shownLife, worstDamage, type SeatState } from '../../core/table'
import type { Entry, KnockOutHow } from '../../core/timeline'
import { BONUSES, type Bonus } from '../../core/turn-order'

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

/** A change in words, for the list in the menu. `bonusOf` says what turn order balance gives a seat, for the words of its scry. */
export function describe(entry: Entry, names: string[], bonusOf: (seat: number) => Bonus | null = () => null): string {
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
    case 'scry': {
      const bonus = bonusOf(entry.seat)
      return `${who(entry.seat)}: ${bonus ? BONUSES[bonus].words : 'scry'} done`
    }
    case 'bonus-mana':
      return `${who(entry.seat)}: bonus mana used`
    case 'back-in':
      return `${who(entry.seat)} is back in`
    case 'still-in':
      return `${who(entry.seat)} is still in`
    case 'counter':
      return `${who(entry.seat)}: ${SIGNED(entry.delta)} ${entry.counter}`
    case 'marker':
      return `${entry.marker[0].toUpperCase()}${entry.marker.slice(1)}: ${entry.seat === null ? 'nobody' : who(entry.seat)}`
    case 'ascend':
      return `${who(entry.seat)}: ascend${entry.on ? '' : ' removed'}`
    case 'day-night':
      return entry.to ? `It becomes ${entry.to}` : 'No day or night'
  }
}

/** The limit a player has reached, for the question "Out?": "0 life", "10 poison" or "21 commander damage". */
export function reasonOf(seat: SeatState): string {
  const how = limitsReached(seat)[0]
  if (how === 'life') return `${shownLife(seat)} life`
  if (how === 'poison') return `${seat.poison} poison`
  return how ? `${worstDamage(seat)} commander damage` : ''
}
