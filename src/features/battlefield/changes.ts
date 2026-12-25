import { askedLimit, worstDamage, type SeatState } from '../../core/table'
import type { Entry, KnockOutHow } from '../../core/timeline'
import { BONUSES, type Bonus } from '../../core/turn-order'
import { HOW } from '../../ui/game-words'

const SIGNED = (n: number) => (n > 0 ? `+${n}` : `−${-n}`)
/** Life as it is shown, with a real minus below 0. */
export const lifeText = (life: number): string => (life < 0 ? `−${-life}` : `${life}`)

/** How someone went out; who counted on below 0 has the life they had, "−4 life" (`outLife`). */
export const outWords = (how: KnockOutHow, life: number | null): string => (how === 'life' && life ? `${lifeText(life)} life` : HOW[how])

/**
 * A change in words, for the list in the menu. `bonusOf` says what turn order balance gives a seat, for the words of its scry. `directed`:
 * whether a "first" entry set the direction; picking only who starts writes a placeholder direction that isn't named (emulator test, 2026-12-19).
 * `life`: what a knock-out by life left them with (`outLife`).
 */
export function describe(entry: Entry, names: string[], bonusOf: (seat: number) => Bonus | null = () => null, directed = true, life: number | null = null): string {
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
      return directed ? `${who(entry.seat)} starts, ${entry.direction === 'clockwise' ? 'clockwise' : 'counterclockwise'}` : `${who(entry.seat)} starts`
    case 'next-turn':
      return 'Turn ended'
    case 'knock-out':
      return `${who(entry.seat)} is out, ${outWords(entry.how, life)}`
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
    case 'cant-lose':
      return entry.on ? `${who(entry.seat)} can't lose` : `${who(entry.seat)} can lose again`
    case 'day-night':
      return entry.to ? `It becomes ${entry.to}` : 'No day or night'
  }
}

/** One change in words that is several entries: a ping or an action, as "Tobin, Isolde: −1 life. Wren: +1 life". `team`: who shares the life of a seat. */
export function describeSeveral(entries: Entry[], name: (seat: number) => string, team: (seat: number) => string): string {
  const hit = new Map<string, string[]>()
  for (const entry of entries) {
    if (entry.kind !== 'life' && entry.kind !== 'poison' && entry.kind !== 'counter') continue
    const what = `${SIGNED(entry.delta)} ${entry.kind === 'counter' ? entry.counter : entry.kind}`
    hit.set(what, [...(hit.get(what) ?? []), (entry.kind === 'life' ? team : name)(entry.seat)])
  }
  return [...hit].map(([what, names]) => `${names.join(', ')}: ${what}`).join('. ')
}

/** What the question "Out?" is about: "0 life", "10 poison" or "21 commander damage". Life below 0 as it is: "−7 life". */
export function reasonOf(seat: SeatState): string {
  const how = askedLimit(seat)
  if (how === 'life') return `${lifeText(seat.life)} life`
  if (how === 'poison') return `${seat.poison} poison`
  return how ? `${worstDamage(seat)} commander damage` : ''
}
