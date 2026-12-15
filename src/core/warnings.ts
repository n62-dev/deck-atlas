import { COMMANDER_DAMAGE_LIMIT, POISON_LIMIT, worstDamage, type SeatState } from './table'
import type { KnockOutHow } from './timeline'

/** What lights a tile's border: how far each of life, poison and commander damage is on the way to knocking the player out. */

export interface Warning {
  kind: Extract<KnockOutHow, 'life' | 'poison' | 'commander-damage'>
  /** 0 just started, 1 at the limit. */
  danger: number
}

const WARN_LIFE = 15
const WARN_POISON = 6
const WARN_COMMANDER_DAMAGE = 12

const share = (value: number) => Math.min(1, Math.max(0, value))

/** Every warning that applies, closest to knocking out first. */
export function warningsOf(seat: SeatState): Warning[] {
  const worst = worstDamage(seat)
  const all: (Warning & { on: boolean })[] = [
    { kind: 'life', on: seat.life < WARN_LIFE, danger: share((WARN_LIFE - seat.life) / WARN_LIFE) },
    { kind: 'poison', on: seat.poison > WARN_POISON, danger: share((seat.poison - WARN_POISON) / (POISON_LIMIT - WARN_POISON)) },
    { kind: 'commander-damage', on: worst >= WARN_COMMANDER_DAMAGE, danger: share((worst - (WARN_COMMANDER_DAMAGE - 1)) / (COMMANDER_DAMAGE_LIMIT - WARN_COMMANDER_DAMAGE + 1)) },
  ]
  return all.filter(warning => warning.on).map(({ kind, danger }) => ({ kind, danger })).sort((a, b) => b.danger - a.danger)
}
