/**
 * One kind of filter in the filter window (et-45): Atlas's Player, Style and Bracket, Chronicle's Table size and Year. At most one value of
 * a kind is chosen; kinds add up. `FilterButton.svelte` offers every kind, `FilterChips.svelte` shows the chosen ones on the page.
 */
export interface FilterKind {
  /** The heading in the window and the name of its chips' group: "Player", "Table size". */
  label: string
  values: FilterValue[]
  /** The chosen value's key, or null for all. */
  chosen: string | null
  /** Chooses a value, or null to let go. */
  choose: (key: string | null) => void
  /** Values of one or two characters (bracket, table size) are circles in the window. */
  circle?: boolean
}

export interface FilterValue {
  key: string
  /** What the chip says in the window: "Tobin", "4". */
  name: string
  /** What the chosen chip says on the page, where there is no heading, if not the name: "Table of 4", "Bracket 2". */
  chip?: string
}

/** The kinds that have a value to offer: no heading without chips (one year, a group without brackets). */
export const offered = (kinds: FilterKind[]): FilterKind[] => kinds.filter(kind => kind.values.length > 0)

/** The kinds with a value chosen, each with that value. */
export const chosenOf = (kinds: FilterKind[]): { kind: FilterKind; value: FilterValue }[] =>
  kinds.flatMap(kind => {
    const value = kind.values.find(({ key }) => key === kind.chosen)
    return value ? [{ kind, value }] : []
  })

/** A second tap on the chosen value lets go of it. */
export const toggle = (kind: FilterKind, key: string): void => kind.choose(kind.chosen === key ? null : key)

/** Lets go of every kind. */
export const clearAll = (kinds: FilterKind[]): void => kinds.forEach(kind => kind.choose(null))

/** "Show 3 decks", "Show 1 player", "No decks match": the window's main button. `unit` is the singular and the plural. */
export const showLabel = (shown: number, [one, many]: [string, string]): string =>
  shown === 0 ? `No ${many} match` : `Show ${shown} ${shown === 1 ? one : many}`
