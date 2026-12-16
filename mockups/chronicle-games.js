// What the example group's games don't say: turns, knock-outs, final places, the winning move. Made up from the game's id, so it is the same every time.
// Two kinds of games, and nothing marks them; the second just has less in it: live games (from October 2026 here), and games from the old page
// (before that: the winner, sometimes the winning move).
const GameDetails = (() => {
  const MOVE_TYPES = { 'combat-damage': 'Combat damage', 'commander-damage': 'Commander damage', 'other-damage': 'Other damage', poison: 'Poison', combo: 'Combo',
    'empty-library': 'Empty library', 'card-says-win': 'Card says “you win”', 'gave-up': 'Gave up', other: 'Other' }
  const MOVES = [['Swung with everything after a board wipe', 'combat-damage'], ['Commander with double strike, twice', 'commander-damage'],
    ['Exsanguinate for 14', 'other-damage'], ['Infect and a pump spell', 'poison'], ['Infinite tokens, then a sacrifice outlet', 'combo'],
    ['Thassa’s Oracle with an empty library', 'card-says-win'], ['Craterhoof Behemoth', 'combat-damage'], ['', null]]
  const OUTS = { life: 'Life', 'commander-damage': 'Commander damage', poison: 'Poison', 'gave-up': 'Gave up', 'empty-library': 'Empty library' }
  const LIVE_FROM = new Date(2026, 9, 1).getTime()
  const cache = new Map()

  const hash = text => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

  /** `live`: turns, start and end, places and how everyone went out. `move`: the winning move and its type, if anyone wrote it. */
  function of(game) {
    if (cache.has(game)) return cache.get(game)
    let seed = hash(game.id)
    const random = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296
    const live = game.playedAt >= LIVE_FROM
    const won = game.winners.length === 1
    const [move, moveType] = won && (live || random() < .5) ? MOVES[Math.floor(random() * MOVES.length)] : ['', null]
    const details = { live, move, moveType }
    if (live) {
      const turns = 6 + Math.floor(random() * 9), minutes = 35 + turns * 6 + Math.floor(random() * 20)
      // Who went out when, one side after another, the last one in the final turn. Teammates go out together; in a draw the ones who drew are still in.
      const losing = [...new Set(game.seats.map(s => s.side))].filter(side => !game.winners.includes(side)).sort(() => random() - .5)
      const hows = Object.keys(OUTS), lastHow = { 'commander-damage': 'commander-damage', poison: 'poison' }[moveType] ?? 'life'   // the last one out agrees with the winning move
      const outs = losing.flatMap((side, k) => {
        const turn = Math.max(3, turns - (losing.length - 1 - k) * (1 + Math.floor(random() * 2))), how = k === losing.length - 1 ? lastHow : hows[Math.floor(random() * hows.length)]
        return game.seats.flatMap((s, seat) => s.side === side ? [{ seat, turn, how }] : [])
      })
      Object.assign(details, { turns, endedAt: game.playedAt + minutes * 60000, outs })
    }
    cache.set(game, details)
    return details
  }

  /** Final places, only for live games: the winning sides first, then whoever went out last. Teammates share a place, and so do those who drew. */
  function places(game) {
    const d = of(game)
    if (!d.live) return null
    const won = new Set(game.winners), lastOutFirst = [...new Set(d.outs.map(o => game.seats[o.seat].side))].reverse()
    return game.seats.map(s => won.has(s.side) ? 1 : won.size + 1 + lastOutFirst.indexOf(s.side))
  }

  return { of, places, MOVE_TYPES, OUTS }
})()
