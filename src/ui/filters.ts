/**
 * One kind of filter in the filter window (et-45): Atlas's Player, Style and Bracket, Chronicle's Table size and Year, and Sort (fb-9). One
 * value of a kind is chosen, or several where `many` says so (any of them matches); kinds add up. A sort kind has `sort`, its default key:
 * nothing chosen is that order, which the window shows as chosen and the page doesn't. `FilterButton.svelte` offers every kind,
 * `FilterChips.svelte` shows the chosen ones on the page.
 */
export interface FilterKind {
  /** The heading in the window and the name of its chips' group: "Player", "Table size". */
  label: string
  values: FilterValue[]
  /** The chosen values' keys; empty for all (or the default order). */
  chosen: string[]
  /** Chooses values, or none to let go. */
  choose: (keys: string[]) => void
  /** Values of one or two characters (bracket, table size) are circles in the window. */
  circle?: boolean
  /** Several values can be chosen at once. */
  many?: boolean
  /** A sort, whose default order is this key. */
  sort?: string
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

/** The chosen values, each with its kind, in the order of the kinds and their values. */
export const chosenOf = (kinds: FilterKind[]): { kind: FilterKind; value: FilterValue }[] =>
  kinds.flatMap(kind => kind.values.filter(({ key }) => kind.chosen.includes(key) && key !== kind.sort).map(value => ({ kind, value })))

/** Whether a chip in the window shows as chosen: a sort's default while nothing else is. */
export const isOn = (kind: FilterKind, key: string): boolean => kind.chosen.includes(key) || (key === kind.sort && !kind.chosen.length)

/** A tap on a chip in the window. A second tap lets go of a filter; a sort keeps one order, its default when let go. */
export function toggle(kind: FilterKind, key: string): void {
  if (kind.sort !== undefined) kind.choose(key === kind.sort || kind.chosen.includes(key) ? [] : [key])
  else if (kind.chosen.includes(key)) kind.choose(kind.chosen.filter(chosen => chosen !== key))
  else kind.choose(kind.many ? [...kind.chosen, key] : [key])
}

/** Lets go of one chosen value: the × on its chip on the page. */
export const letGo = (kind: FilterKind, key: string): void => kind.choose(kind.chosen.filter(chosen => chosen !== key))

/** Lets go of every kind; sorts go back to their default. */
export const clearAll = (kinds: FilterKind[]): void => kinds.forEach(kind => kind.choose([]))

/** "Show 3 decks", "Show 1 player", "No decks match": the window's main button. `unit` is the singular and the plural. */
export const showLabel = (shown: number, [one, many]: [string, string]): string =>
  shown === 0 ? `No ${many} match` : `Show ${shown} ${shown === 1 ? one : many}`

/** One value of a kind as its keys: none for null. */
export const keysOf = (value: string | number | null | undefined): string[] => (value === null || value === undefined ? [] : [String(value)])
