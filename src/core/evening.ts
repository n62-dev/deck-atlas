/**
 * The evening a game belongs to, by the phone's clock: the day its game night began. A night runs until 6 in the morning, so a game at 00:20
 * on 1 January belongs to 31 December and to the old year (Norman, 2026-12-16). The year chips and the list of nights both go by it.
 */
export function eveningOf(playedAt: number): Date {
  const played = new Date(playedAt)
  // By the clock's hours rather than 6 hours back, which a change of the clocks would move.
  return new Date(played.getFullYear(), played.getMonth(), played.getDate() - (played.getHours() < 6 ? 1 : 0))
}
