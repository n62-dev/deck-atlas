/**
 * Names as the app compares them, the same for search and for the duplicate checks: whatever the case, the accents and the kind of
 * apostrophe, so "jotun" finds "Jötun" and "Praetors’ Voice" typed on an iPhone is Scryfall's "Praetors' Voice".
 */
export const plain = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[‘’`´]/g, "'")

/** The same name, also with other spaces: "krenko,  mob boss " is "Krenko, Mob Boss". */
export const sameName = (a: string, b: string): boolean => key(a) === key(b)
const key = (name: string) => plain(name).replace(/\s+/g, ' ').trim()
