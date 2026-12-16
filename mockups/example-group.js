// A made-up group for the Atlas, Chronicle and Settings mockups. Four versions, chosen with the purple "mockup" tab (LOOKS.group):
// normal, empty, many (12 players, 60 decks) and long (long names). All names are made up. The games are generated, with a fixed seed.
// Numbers come from the same formula as src/core/ranking.ts, so records and percentages agree everywhere.
const ExampleGroup = (() => {
  const STYLES = ['aggro', 'control', 'combo', 'midrange']
  const NAMES = ['Wren', 'Tobin', 'Isolde', 'Caspian', 'Odette', 'Fenn', 'Marlow', 'Petra', 'Soren', 'Linnea', 'Bram', 'Calla']
  // owner index, commander, second commander, short name, bracket, [aggro, control, combo, midrange] or null, colours, link, strength
  const DECKS = [
    [0, 'Krenko, Mob Boss', '', 'Krenko', 3, [70, 0, 0, 30], 'R', 'moxfield.com/decks/k7Qd2', 1.5],
    [0, 'Atraxa, Praetors’ Voice', '', 'Atraxa', 4, [0, 20, 20, 60], 'WUBG', 'moxfield.com/decks/aT4xa', 1.1],
    [0, 'Ghave, Guru of Spores', '', 'Ghave', null, null, 'WBG', '', 0.8],
    [1, 'Thrasios, Triton Hero', 'Tymna the Weaver', 'Thrasios + Tymna', 4, [0, 20, 60, 20], 'WUBG', 'archidekt.com/decks/2208841', 1.3],
    [1, 'Meren of Clan Nel Toth', '', 'Meren', 3, [0, 10, 20, 70], 'BG', 'moxfield.com/decks/mEr3n', 0.9],
    [1, 'Atraxa, Praetors’ Voice', '', 'Atraxa', 3, [0, 40, 0, 60], 'WUBG', '', 1.0],
    [1, 'Kess, Dissident Mage', '', 'Kess', 4, [0, 60, 0, 40], 'UBR', 'archidekt.com/decks/1960213', 0.8],
    [2, 'Edgar Markov', '', 'Edgar', 3, [80, 0, 0, 20], 'WBR', 'moxfield.com/decks/eDg4r', 1.4],
    [2, 'Talrand, Sky Summoner', '', 'Talrand', 2, [30, 50, 0, 20], 'U', '', 0.7],
    [2, 'Korvold, Fae-Cursed King', '', 'Korvold', 4, [20, 0, 40, 40], 'BRG', 'moxfield.com/decks/kOrv0', 1.0],
    [3, 'The Ur-Dragon', '', 'Ur-Dragon', 3, [50, 0, 0, 50], 'WUBRG', 'archidekt.com/decks/1442907', 1.0],
    [3, 'Zada, Hedron Grinder', '', 'Zada', 2, [30, 0, 50, 20], 'R', '', 0.6],
    [3, 'Prosper, Tome-Bound', '', 'Prosper', null, null, 'BR', '', 0.9],
    [4, 'Muldrotha, the Gravetide', '', 'Muldrotha', 3, [0, 50, 20, 30], 'BGU', 'moxfield.com/decks/mUld5', 0.9],
    [4, 'Lathril, Blade of the Elves', '', 'Lathril', 2, [40, 0, 0, 60], 'BG', '', 0.7],
    [4, 'Niv-Mizzet, Parun', '', 'Niv-Mizzet', 4, [0, 50, 50, 0], 'UR', 'moxfield.com/decks/nIv99', 1.1],
    [5, 'Yuriko, the Tiger’s Shadow', '', 'Yuriko', 3, [50, 20, 30, 0], 'UB', 'moxfield.com/decks/yUr1k', 1.0],
    [5, 'Gishath, Sun’s Avatar', '', 'Gishath', null, null, 'WRG', '', 0.8],
  ]
  const MORE = ['Kaalia of the Vast', 'Omnath, Locus of Creation', 'Sythis, Harvest’s Hand', 'Korlessa, Scale Singer', 'Lord Windgrace', 'Breya, Etherium Shaper',
    'Chulane, Teller of Tales', 'Tatyova, Benthic Druid', 'Kykar, Wind’s Fury', 'Ezuri, Claw of Progress', 'Go-Shintai of Life’s Origin', 'Ghalta, Primal Hunger',
    'Hapatra, Vizier of Poisons', 'Isshin, Two Heavens as One', 'Jodah, the Unifier', 'Karador, Ghost Chieftain', 'Lord Skitter, Sewer King', 'Magda, Brazen Outlaw',
    'Neheb, the Eternal', 'Olivia, Crimson Bride', 'Prime Speaker Vannifar', 'Queen Marchesa', 'Rhys the Redeemed', 'Sakashima of a Thousand Faces', 'Teysa Karlov',
    'Urza, Lord High Artificer', 'Vial Smasher the Fierce', 'Wulfgar of the Tide', 'Xyris, the Writhing Storm', 'Yawgmoth, Thran Physician', 'Zaxara, the Exemplary',
    'Aminatou, the Fateshifter', 'Bruna, Light of Alabaster', 'Cazur, Ruthless Stalker', 'Dihada, Binder of Wills', 'Esika, God of the Tree', 'Feather, the Redeemed',
    'Grenzo, Dungeon Warden', 'Hakbal of the Surging Soul', 'Inalla, Archmage Ritualist']

  const rng = seed => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296

  /** Games on Friday evenings, the newest on 11 December 2026, newest first. Most players use their own decks, now and then one borrows. */
  function makeGames(players, decks, count, seed) {
    const random = rng(seed), pick = list => list[Math.floor(random() * list.length)]
    const games = [], weeks = Math.ceil(count / 2.2)
    for (let i = 0; i < count; i++) {
      const size = random() < .08 ? 2 : random() < .25 ? 3 : random() < .88 ? 4 : 5
      const seated = []
      while (seated.length < Math.min(size, players.length)) { const p = pick(players); if (!seated.includes(p)) seated.push(p) }
      const seats = seated.map((player, side) => {
        const own = decks.filter(d => d.player === player.id)
        const pool = random() < .88 && own.length ? own : decks.filter(d => d.player !== player.id)
        return { player: player.id, deck: pick(pool).id, side }
      })
      const weights = seats.map(seat => decks.find(d => d.id === seat.deck).strength)
      const draw = random() < .05
      let roll = random() * weights.reduce((a, b) => a + b, 0), winner = 0
      while (roll > weights[winner]) roll -= weights[winner++]
      const night = Math.floor(i / 2.2)
      games.push({ id: `g${i + 1}`, playedAt: new Date(2026, 11, 11 - 7 * (weeks - 1 - night), 20, 10 * (i % 4)).getTime(), seats,
        winners: draw ? seats.map(s => s.side) : [winner], note: i % 9 === 4 ? 'Won on the last turn, three of us had lethal.' : '' })
    }
    return games.reverse()
  }

  function build(kind) {
    const names = kind === 'many' ? NAMES : NAMES.slice(0, kind === 'empty' ? 1 : 6)
    const players = names.map((name, i) => ({ id: `p${i + 1}`, name, usesApp: i < 5 || i > 5 && i % 3 !== 0 }))
    const rows = kind === 'empty' ? [] : [...DECKS]
    if (kind === 'many') MORE.forEach((commander, i) => {
      const r = rng(i + 7), steps = () => Math.floor(r() * 13) * 5
      const a = steps(), c = Math.min(100 - a, steps()), k = Math.min(100 - a - c, steps())
      rows.push([i % 12, commander, '', commander.split(',')[0].split(' ').slice(0, 2).join(' '), i % 7 === 0 ? null : 1 + i % 5, i % 9 === 4 ? null : [a, c, k, 100 - a - c - k],
        'WUBRG'.slice(i % 5, i % 5 + 1 + i % 3), i % 3 ? '' : `moxfield.com/decks/x${i}9a`, .6 + r()])
    })
    const decks = rows.map(([owner, commander, secondCommander, label, bracket, mix, colors, deckUrl, strength], i) => ({
      id: `d${i + 1}`, player: players[owner].id, commander, secondCommander, label, bracket, colors, deckUrl, strength,
      mix: mix && Object.fromEntries(STYLES.map((s, j) => [s, mix[j]])) }))
    if (kind === 'long') {
      players[1].name = 'Bartholomew Featherstonehaugh'; players[3].name = 'Maximilian von Hohenzollern II'
      Object.assign(decks[0], { label: 'Krenko, Mob Boss, the Goblin Tribal Pile' })
      Object.assign(decks[3], { label: 'Thrasios, Triton Hero + Tymna the Weaver', commander: 'Thrasios, Triton Hero', secondCommander: 'Tymna the Weaver' })
      Object.assign(decks[10], { label: 'The Ur-Dragon, Eternal Wish of Five Colours', deckUrl: 'archidekt.com/decks/1442907/the-ur-dragon-eternal-wish-of-five-colours' })
    }
    const games = kind === 'empty' ? [] : makeGames(players, decks, kind === 'many' ? 190 : 46, kind === 'many' ? 11 : 5)
    if (kind === 'normal' || kind === 'long') addRareCases(players, games)
    return { kind, name: kind === 'empty' ? 'New group' : 'Friday table', me: 'p1', players, decks, games }
  }

  /** For Chronicle: a guest with only 3 games, a game after midnight, and a Two-Headed Giant game. */
  function addRareCases(players, games) {
    players.push({ id: 'p7', name: 'Juno', usesApp: false })
    const at = (month, day, hour, minute) => new Date(2026, month - 1, day, hour, minute).getTime()
    const seats = list => list.map(([player, deck], side) => ({ player, deck, side }))
    games.push(
      { id: 'g47', playedAt: at(12, 12, 0, 20), seats: seats([['p7', 'd3'], ['p1', 'd1'], ['p3', 'd8'], ['p2', 'd5']]), winners: [0], note: '' },
      { id: 'g48', playedAt: at(12, 4, 22, 30), seats: seats([['p7', 'd9'], ['p4', 'd13'], ['p5', 'd14']]), winners: [2], note: '' },
      { id: 'g49', playedAt: at(11, 27, 22, 15), seats: seats([['p7', 'd3'], ['p6', 'd17'], ['p1', 'd2'], ['p2', 'd4']]), winners: [1], note: '' },
      { id: 'g50', type: 'two-headed-giant', playedAt: at(12, 11, 21, 45), winners: [1], note: 'Our first Two-Headed Giant.',
        seats: [{ player: 'p1', deck: 'd1', side: 0 }, { player: 'p2', deck: 'd5', side: 1 }, { player: 'p3', deck: 'd9', side: 0 }, { player: 'p4', deck: 'd11', side: 1 }] },
    )
    games.sort((a, b) => b.playedAt - a.playedAt)
  }

  const cache = {}
  const get = kind => cache[kind] ??= build(kind)
  const current = () => get(LOOKS.group)

  // ----- Looking things up -----
  const deckName = d => d.label || d.commander
  const playerName = (group, id) => group.players.find(p => p.id === id)?.name ?? '?'
  const mixShares = mix => mix && Object.values(mix).reduce((sum, n) => sum + n, 0) === 100 ? mix : null
  /** The archetypes with the biggest share. Two on an exact tie, which is a hybrid. */
  const mainStyles = mix => { if (!mix) return []; const top = Math.max(...STYLES.map(s => mix[s])); return STYLES.filter(s => mix[s] === top && top > 0) }
  const styleLabel = mix => mix ? mainStyles(mix).map(s => s[0].toUpperCase() + s.slice(1)).join(' / ') : 'No style yet'
  /** Whether others may change a deck: its owner always, everyone if the owner doesn't use the app. */
  const mayEdit = (group, deck) => { const owner = group.players.find(p => p.id === deck.player); return owner.id === group.me || !owner.usesApp }

  // ----- Counting, as in src/core/ranking.ts -----
  /** One result per seat of every game with exactly one winning side. */
  function results(group) {
    if (group.cached?.length === group.games.length) return group.cached.list
    const owner = Object.fromEntries(group.decks.map(d => [d.id, d.player]))
    const list = group.games.filter(g => g.winners.length === 1).flatMap(g => {
      const sides = new Set(g.seats.map(s => s.side)).size
      return g.seats.map(s => ({ game: g.id, playedAt: g.playedAt, sides, side: s.side, player: s.player, deck: s.deck, owner: owner[s.deck], won: s.side === g.winners[0] }))
    })
    group.cached = { length: group.games.length, list }
    return list
  }
  function winRate(list, table = 4) {
    const wins = list.filter(r => r.won).length
    if (!wins) return 0
    if (wins === list.length) return 1
    let low = 0, high = 1
    for (let i = 0; i < 30; i++) {
      const rate = (low + high) / 2, strength = rate / (1 - rate) * (table - 1)
      const expected = list.reduce((sum, r) => sum + strength / (strength + r.sides - 1), 0)
      if (expected < wins) low = rate; else high = rate
    }
    return high
  }
  /** Games, wins and the win rate at a table of 4 for a list of results; `place` is only for those with 5 games. */
  const record = (list, table = 4) => ({ games: list.length, wins: list.filter(r => r.won).length, rate: winRate(list, table), enough: list.length >= 5 })
  /** A deck's own number counts only the games its owner played with it. */
  const deckRecord = (group, deck) => record(results(group).filter(r => r.deck === deck.id && r.owner === r.player))
  /** The others who played a deck: one record each. */
  function playedByOthers(group, deck) {
    const by = new Map()
    for (const r of results(group)) if (r.deck === deck.id && r.owner !== r.player) by.set(r.player, [...(by.get(r.player) ?? []), r])
    return [...by].map(([player, list]) => ({ player, ...record(list) })).sort((a, b) => b.games - a.games)
  }
  const percent = rate => `${Math.round(rate * 100)}%`

  return { STYLES, get, current, deckName, playerName, mixShares, mainStyles, styleLabel, mayEdit, results, winRate, record, deckRecord, playedByOthers, percent }
})()
