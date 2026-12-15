import { isFields, text, type Fields } from './old-values'

export interface OldPlayer {
  id: string
  area: string
  /** Its id in this app. */
  newId: string
  deleted: boolean
  hasDecks: boolean
  raw: Fields
}

/**
 * "This is me": a friend's own player takes over the one the page's owner had added for them. Returns the claimed
 * player's new id and the claimant's. The old page's rules: the claimed player is in the owner's area, has no decks,
 * claims nobody and has the same name. Two claims on one player, or two from one area, count for nobody.
 */
export function validClaims(players: OldPlayer[], ownerArea: string): Map<string, string> {
  const claimants = players.filter(player => !player.deleted && isFields(player.raw.claims))
  const sameName = (a: OldPlayer, b: OldPlayer) => text(a.raw.name, 40).toLowerCase() === text(b.raw.name, 40).toLowerCase()

  const claims = claimants.flatMap(claimant => {
    const { id, area } = claimant.raw.claims as Fields
    const claimed = players.find(player => player.id === id && player.area === (area ?? ''))
    const holds = claimed && !claimed.deleted && !claimed.hasDecks && !claimants.includes(claimed)
      && (claimed.area === '' || claimed.area === ownerArea) && claimed.area !== claimant.area && sameName(claimed, claimant)
    return holds ? [{ claimant, claimed }] : []
  })
  const uncontested = claims.filter(claim => claims.every(other =>
    other === claim || (other.claimed !== claim.claimed && other.claimant.area !== claim.claimant.area)
  ))
  return new Map(uncontested.map(({ claimant, claimed }) => [claimed.newId, claimant.newId]))
}
