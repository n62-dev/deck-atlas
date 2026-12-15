export type OldKind = 'players' | 'decks' | 'games'

/** Names a record within a backup, where two areas can hold the same id. The app's own ids are random. */
export function newId(kind: OldKind, area: string, id: string): string {
  return `old/${kind}/${area}/${id}`
}

export type FindId = (id: unknown, area: unknown) => string | null

/**
 * Finds the record an old one refers to. The same id can exist in several areas (one per person), and older records
 * don't say which they mean. Then the old page took the most trusted copy: the oldest folder (area ""), then the page
 * owner's area, then by name of the area.
 */
export function idFinder(kind: OldKind, records: { id: string; area: string }[], ownerArea: string): FindId {
  const rank = (area: string) => (area === '' ? 0 : area === ownerArea ? 1 : 2)
  const sorted = [...records].sort((a, b) => rank(a.area) - rank(b.area) || (a.area < b.area ? -1 : 1))
  return (id, area) => {
    const found = sorted.find(record => record.id === id && record.area === area) ?? sorted.find(record => record.id === id)
    return found ? newId(kind, found.area, found.id) : null
  }
}
