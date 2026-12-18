// Made-up games for games-tab.html: three evenings shown in the Games tab, and older games (not shown) that only feed the head-to-head.
const GamesTabData = (() => {
  const players = { w: 'Wren', t: 'Tobin', i: 'Isolde', c: 'Caspian', f: 'Fenn', s: 'Sorrel' }
  // The commander's picture stands in as its colours in stripes, as in decks.js.
  const decks = {
    grisla: { name: 'Grisla, Ember Matron', owner: 'w', colors: 'R' },
    oswin: { name: 'Oswin of the Hollow Bell', owner: 'w', colors: 'WB' },
    udo: { name: 'Marrow-King Udo', owner: 't', colors: 'BG' },
    pell: { name: 'Captain Pell Saltwind', owner: 't', colors: 'UR' },
    thessaly: { name: 'Thessaly, Root Weaver', owner: 'i', colors: 'GW' },
    vey: { name: 'Vey, the Quiet Tide', owner: 'i', colors: 'U' },
    brannoch: { name: 'Brannoch the Unbroken', owner: 'c', colors: 'RW' },
    ashgrave: { name: 'Lady Ashgrave', owner: 'c', colors: 'BR' },
    quill: { name: 'Quill, Archivist of Ruin', owner: 'f', colors: 'UB' },
    sparrow: { name: 'The Sparrow Court', owner: 'f', colors: 'WUG' },
    bramble: { name: 'Mother Bramblewick', owner: 's', colors: 'G' },
    iskra: { name: 'Iskra, Storm Herald', owner: 's', colors: 'URW' },
  }
  const deckOf = { w: ['grisla', 'oswin'], t: ['udo', 'pell'], i: ['thessaly', 'vey'], c: ['brannoch', 'ashgrave'], f: ['quill', 'sparrow'], s: ['bramble', 'iskra'] }

  /** seats "w:grisla t:udo"; `won` the players who won ('' for a draw), `drew` who drew; `teams` for Two-Headed Giant: [['w','t'],['i','c']]. */
  const game = (at, seats, won, { turns, minutes, drew = '', teams = null }) => ({
    at, seats: seats.split(' ').map(s => { const [player, deck] = s.split(':'); return { player, deck } }),
    won: won ? won.split(' ') : [], drew: drew ? drew.split(' ') : [], teams, turns, minutes,
  })

  const evenings = [
    { date: new Date(2026, 11, 11), games: [
      game('19:40', 'w:grisla t:udo i:thessaly c:brannoch', 'w', { turns: 11, minutes: 74 }),
      game('21:05', 'w:oswin t:pell i:vey c:ashgrave', 'i', { turns: 9, minutes: 58 }),
      game('22:20', 'w:grisla t:udo i:vey c:ashgrave', 'i c', { turns: 8, minutes: 51, teams: [['w', 't'], ['i', 'c']] }),
      game('23:30', 'w:grisla t:udo f:quill', 'w', { turns: 7, minutes: 40 }),
    ] },
    { date: new Date(2026, 11, 4), games: [
      game('19:30', 'w:oswin t:pell i:thessaly f:sparrow s:bramble', 'f', { turns: 13, minutes: 96 }),
      game('21:20', 'w:grisla t:udo i:vey f:quill s:iskra', 's', { turns: 10, minutes: 71 }),
      game('22:45', 'w:oswin t:pell f:quill s:bramble', '', { turns: 12, minutes: 66, drew: 't f' }),
      game('23:55', 'w:grisla t:udo i:thessaly s:iskra', 'w', { turns: 8, minutes: 45 }),
      game('00:50', 't:pell f:sparrow s:bramble', 'f', { turns: 6, minutes: 30 }),
    ] },
    { date: new Date(2026, 10, 27), games: [
      game('19:45', 'w:oswin t:udo i:thessaly c:brannoch f:quill s:iskra', 'c', { turns: 14, minutes: 110 }),
      game('21:50', 'w:oswin f:quill s:iskra', 's', { turns: 7, minutes: 38 }),
      game('21:55', 't:udo i:vey c:brannoch', 't', { turns: 9, minutes: 44 }),
    ] },
  ]

  // Older games, made up the same way every time; some players win more often than others.
  let seed = 42
  const random = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296
  const strength = { w: 1, t: .55, i: 1.1, c: 1, f: 1.7, s: .9 }
  const older = Array.from({ length: 34 }, () => {
    const at = Object.keys(players).sort(() => random() - .5).slice(0, 3 + Math.floor(random() * 3))
    const seats = at.map(p => ({ player: p, deck: deckOf[p][Math.floor(random() * 2)] }))
    if (random() < .06) return { seats, won: [], drew: at.slice(0, 2), teams: null }
    let pick = random() * at.reduce((sum, p) => sum + strength[p], 0)
    const winner = at.find(p => (pick -= strength[p]) < 0) ?? at[0]
    return { seats, won: [winner], drew: [], teams: null }
  })

  return { players, decks, evenings, all: [...evenings.flatMap(e => e.games), ...older] }
})()
