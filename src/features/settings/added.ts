/**
 * What the toast says when devices came onto the group's list: "Tobin was added", "Tobin and Wren were added". A server is
 * named with its label, "Cleo, a server," (`nearby.svelte.ts`), so that one alone reads as "Cleo, a server, was added".
 */
export function addedText(who: readonly string[]): string {
  if (who.length === 1) return `${who[0]} was added`
  return `${who.slice(0, -1).join(', ')} and ${who[who.length - 1]} were added`
}
