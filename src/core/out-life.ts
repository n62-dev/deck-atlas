import type { Running } from './running'
import { apply, startTable } from './table'

/**
 * The life of the player whom the entry at `index` knocked out by life: below 0 if it had counted on below 0 ("Can't lose" or "Still in"; Norman, 2026-12-24),
 * otherwise 0, also where the last hit was bigger than what was left. null: not a knock-out by life. Nothing of it is stored.
 */
export function outLife({ setup, timeline }: Running, index: number): number | null {
  const out = timeline[index]
  if (out?.kind !== 'knock-out' || out.how !== 'life') return null
  let table = startTable(setup)
  // Whether the life below 0 was counted there; it holds until the life is 0 or more again.
  let counted = false
  for (const entry of timeline.slice(0, index)) {
    table = apply(table, entry)
    const { life, cantLose, answered } = table.seats[out.seat]
    counted = life < 0 && (counted || cantLose || answered.includes('life'))
  }
  return counted ? table.seats[out.seat].life : 0
}
