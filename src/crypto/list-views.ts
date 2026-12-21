import type { EditCheck } from './edit'
import { decodeKeys, type ListBody } from './list'

/** What the replay and the edit check ask of the member list (split from `list.ts`, which `tests/folders.test.ts` keeps under 300 lines). */

/** What the replay asks of the list (the same shape as `ReplayList` in `src/core/replay.ts`, which this folder may not import). */
export const replayListOf = (list: ListBody) => ({
  admin: list.admin.phone,
  phones: list.phones.map(({ id, player, added }) => ({ id, player, added })),
  kept: list.kept,
  dropped: list.dropped,
  ...(list.cutoff !== undefined && { cutoff: list.cutoff }),
})

/**
 * What `openEdit` asks of the list. The list has to come from `readList`, which checked the keys. The signers are the listed phones and the removed ones: an edit of a removed
 * phone that the admin hasn't kept is believed as to its signature, and held as waiting (section 4), never counted (the replay knows only the listed phones).
 */
export function editCheckOf(list: ListBody): EditCheck {
  const signers = [...list.phones, ...list.removed]
  return { group: list.group, lowestSuite: list.lowestSuite, phones: signers.map(({ id, keys }) => ({ id, keys: decodeKeys(keys)! })), kept: new Set(list.kept) }
}
