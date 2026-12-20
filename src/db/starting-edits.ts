import type { StartingFile } from '../core/starting-file'
import type { StoredEdit } from '../crypto/edit'
import { isKnownSuite } from '../crypto/suite'
import { editId } from '../crypto/sign'

/**
 * Starting a group from the starting file (section 7 of docs/members-design.md) uses the same step as a Fresh start: each record becomes one
 * edit by "the start", dated with the record's own time, and the first list has all their ids as `kept`. The admin signs that list (`signList`);
 * the app then takes the list (`firstList`) and the edits (`takeEdits`). The edits need no signature (the list vouches for their ids), and
 * their record ids needn't name their maker. Each id is the hash of what is signed, so every phone works out the same ids from the same file.
 */

/** The signer of every starting edit. It is never on a list: only `kept` lets its edits in. */
export const START_SIGNER = 'start'

export interface StartingEdits {
  edits: StoredEdit[]
  /** The ids, sorted: the first list's `kept`. */
  kept: string[]
}

/** Null if the suite is not one this app knows. `file` has to come from `readStartingFile`. */
export async function startingEdits(file: StartingFile, group: string): Promise<StartingEdits | null> {
  if (!isKnownSuite(file.suite)) return null
  const edits = file.records.map(({ id, time, fields }): StoredEdit => ({ suite: file.suite, group, record: id, signer: START_SIGNER, time, create: true, fields }))
  const ids = await Promise.all(edits.map(({ suite, ...body }) => editId(suite, body)))
  return { edits, kept: [...ids].sort() }
}
