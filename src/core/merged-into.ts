interface Mergeable {
  id: string
  mergedInto: string | null
}

/**
 * Finds the record that stands for another one after merging. Two phones can merge in opposite directions, which forms a
 * circle; then the smallest id in it stays.
 */
export function mergeFinder(records: Mergeable[]): (id: string) => string {
  const next = new Map(records.map(record => [record.id, record.mergedInto]))
  return id => followMerges(other => next.get(other), id)
}

/** The same, for records kept somewhere else: `next` says where a record was merged into, if anywhere. */
export function followMerges(next: (id: string) => string | null | undefined, id: string): string {
  const path = [id]
  for (;;) {
    const following = next(path[path.length - 1])
    if (!following) return path[path.length - 1]
    const circle = path.indexOf(following)
    if (circle >= 0) return path.slice(circle).reduce((a, b) => (a < b ? a : b))
    path.push(following)
  }
}

/** The records to offer in a list: not deleted, and not merged into another one. */
export function listed<T extends Mergeable & { deletedAt: number | null }>(records: T[]): T[] {
  const find = mergeFinder(records)
  return records.filter(record => record.deletedAt === null && find(record.id) === record.id)
}
