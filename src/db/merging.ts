import { candidates, mergePair, mergeProblem, possibleTwins, type Candidate, type MergeAccess, type MergeData, type MergePair, type Side } from '../core/merging'
import type { Database } from './database'
import { edit, NotOwner } from './edit'

/** Merging a player or deck added twice. The rules are in src/core/merging.ts; see "Merging duplicates" in docs/data-and-sync.md. */

async function readData(db: Database): Promise<MergeData> {
  return {
    me: (await db.getOwn())?.me ?? null,
    players: await db.players.toArray(),
    decks: await db.decks.toArray(),
    games: await db.games.toArray(),
  }
}

/** Whom this player or deck could be the same as. */
export async function readCandidates(db: Database, id: string): Promise<{ self: Side; others: Candidate[] }> {
  return candidates(id, await readData(db))
}

/** The two side by side. */
export async function readMergePair(db: Database, a: string, b: string): Promise<MergePair> {
  return mergePair(a, b, await readData(db))
}

/** Pairs that may be the same, for the notice. */
export async function readPossibleTwins(db: Database): Promise<[string, string][]> {
  return possibleTwins(await readData(db))
}

/** Thrown by `mergeInto` with what the screen says. */
export class NotMerged extends Error {}

/**
 * Merges `away` into `stays`, for good: `away` is the same as `stays` from now on, and leaves every list. It is an edit of `away`'s
 * `mergedInto`, so it reaches the other phones and the file like any edit, and only who may change `away` may do it.
 */
export async function mergeInto(db: Database, away: string, stays: string): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    const problem = mergeProblem(away, stays, await readData(db))
    if (problem) throw new NotMerged(problem)
    await edit(db, away, { mergedInto: stays })
  })
}

/** The merge screens' access to this database. Atlas and Chronicle hand it to ui/Merging.svelte, which can't use the database. */
export const mergeAccess = (db: Database): MergeAccess => ({
  candidates: id => readCandidates(db, id),
  pair: (a, b) => readMergePair(db, a, b),
  twins: () => readPossibleTwins(db),
  merge: async (away, stays) => {
    try {
      await mergeInto(db, away, stays)
      return null
    } catch (error) {
      if (error instanceof NotMerged) return error.message
      if (error instanceof NotOwner) return `Only ${error.owner || 'its owner'} can merge it away now.`
      console.error(error)
      return 'Not merged. Try again.'
    }
  },
})
