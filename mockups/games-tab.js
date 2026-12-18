// games-tab.html: two ways to show Chronicle's Games tab, and two ways to show "Head to head" on a player's page (Norman's phone test, 2026-12-18).
// The switch at the top flips between the four; ?show=games-a | games-b | h2h-a | h2h-b opens one directly.
(() => {
  const { players, decks, evenings, all } = GamesTabData
  const esc = text => String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  const name = id => players[id]
  /** "Wren, Tobin and Isolde" */
  const and = list => list.reduce((text, n, i) => i === 0 ? n : `${text}${i === list.length - 1 ? ' and ' : ', '}${n}`, '')
  const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
  const hours = minutes => minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`

  const COLOURS = { W: '#e6dfc4', U: '#6aa5dc', B: '#645d6a', R: '#d6705e', G: '#6aab78' }
  const stripes = deck => {
    const colours = [...decks[deck].colors].map(c => COLOURS[c]), step = 100 / colours.length
    return `linear-gradient(115deg, ${colours.map((c, i) => `${c} ${i * step}% ${(i + 1) * step}%`).join(', ')})`
  }
  /** The commander's picture (here its colours); two decks share the square, one half each. */
  const art = (list, cls = '') => `<span class="art ${cls}" aria-hidden="true">${list.map(d => `<i style="background:${stripes(d)}"></i>`).join('')}</span>`

  const icon = paths => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`
  const TROPHY = icon('<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>')
  const PEOPLE = icon('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>')
  const CLOCK = icon('<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>')
  const CHEVRON = icon('<path d="m9 18 6-6-6-6"/>')

  // ---------- What a game and an evening say ----------
  const seatOf = (g, p) => g.seats.find(s => s.player === p)
  const winnerSeats = g => g.won.map(p => seatOf(g, p))
  const losers = g => g.seats.filter(s => !g.won.includes(s.player) && !g.drew.includes(s.player)).map(s => s.player)
  const kind = g => g.teams ? 'Two-Headed Giant' : 'free-for-all'
  const tableSize = g => g.teams ? '2 vs 2' : plural(g.seats.length, 'player')
  function eveningSum(e) {
    const wins = new Map(); let draws = 0, minutes = 0
    const at = new Set()
    for (const g of e.games) {
      g.seats.forEach(s => at.add(s.player)); minutes += g.minutes
      if (!g.won.length) draws++
      g.won.forEach(p => wins.set(p, (wins.get(p) ?? 0) + 1))
    }
    return { wins: [...wins].sort((a, b) => b[1] - a[1]), draws, players: at.size, minutes }
  }
  const day = (date, long) => date.toLocaleDateString('en-GB', long ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'short', day: 'numeric', month: 'short' })

  // ---------- Games, version A: a labelled evening head, each game a row of seat chips with the winner lit ----------
  const openA = new Set([0])
  function gamesA() {
    return `<p class="explain">Version A · Each evening says its wins in words; each game is a row of everyone who sat at the table, the winner lit up in blue with their deck.</p>
      <div class="evenings-a">${evenings.map((e, k) => {
        const sum = eveningSum(e), open = openA.has(k)
        return `<section class="evening-a${open ? ' open' : ''}">
          <button class="evening-head" data-evening="${k}" aria-expanded="${open}">
            <span class="top"><b>${day(e.date)}</b><span class="facts">${plural(e.games.length, 'game')} · ${PEOPLE}${plural(sum.players, 'player')}</span><span class="chevron">${CHEVRON}</span></span>
            <span class="tally"><span class="label">${TROPHY}Wins tonight</span>${sum.wins.map(([p, n]) => `<span class="count">${esc(name(p))} <b>${n}</b></span>`).join('')}${sum.draws ? `<span class="count">Draw <b>${sum.draws}</b></span>` : ''}</span>
          </button>
          ${open ? `<ol class="games-a">${e.games.map((g, n) => gameRowA(g, n)).join('')}</ol>` : ''}
        </section>`
      }).join('')}</div>`
  }
  function gameRowA(g, n) {
    const won = winnerSeats(g)
    const chip = s => {
      const winner = g.won.includes(s.player), drew = g.drew.includes(s.player)
      return `<span class="seat${winner ? ' winner' : ''}${drew ? ' drew' : ''}">${art([s.deck], 'tiny')}${esc(name(s.player))}${winner ? TROPHY : ''}${drew ? '<em>=</em>' : ''}</span>`
    }
    const seats = g.teams
      ? g.teams.map(team => `<span class="team">${team.map(p => chip(seatOf(g, p))).join('')}</span>`).join('<span class="vs">vs</span>')
      : g.seats.map(chip).join('')
    const head = won.length
      ? `<b>${esc(and(won.map(s => name(s.player))))} won</b><small>with ${esc(won.map(s => decks[s.deck].name).join(' + '))}</small>`
      : `<b>Draw</b><small>${esc(and(g.drew.map(name)))} were left, nobody won</small>`
    return `<li class="game-a">
      <span class="who">${art(won.length ? won.map(s => s.deck) : g.drew.map(p => seatOf(g, p).deck), 'mid' + (won.length ? '' : ' draw'))}<span class="what">${head}</span><span class="nr">Game ${n + 1}<br>${g.at}</span></span>
      <span class="seats">${seats}</span>
      <span class="meta">${PEOPLE}${tableSize(g)}${g.teams ? ' · Two-Headed Giant' : ''} · ${g.turns} turns · ${CLOCK}${hours(g.minutes)}</span>
    </li>`
  }

  // ---------- Games, version B: an evening summary, then each game a card with the winner's picture large ----------
  function gamesB() {
    return `<p class="explain">Version B · Each evening starts with a summary in labelled numbers; each game is a card: the winner's commander large, who won, and who they beat.</p>
      ${evenings.map(e => {
        const sum = eveningSum(e), most = sum.wins[0][1], tied = sum.wins.filter(([, n]) => n === most).map(([p]) => name(p))
        return `<section class="evening-b">
          <h3>${day(e.date, true)}</h3>
          <div class="summary">
            <span class="stat"><b>${e.games.length}</b><small>games</small></span>
            <span class="stat"><b>${sum.players}</b><small>players</small></span>
            <span class="stat"><b>${hours(sum.minutes)}</b><small>played</small></span>
            <span class="stat"><b>${sum.draws}</b><small>${sum.draws === 1 ? 'draw' : 'draws'}</small></span>
            <p class="top-winner">${TROPHY}<span>Most wins: <b>${esc(and(tied))}</b>, ${most} of ${e.games.length} games${tied.length > 1 ? ' each' : ''}</span></p>
          </div>
          <div class="cards">${e.games.map((g, n) => gameCardB(g, n)).join('')}</div>
        </section>`
      }).join('')}`
  }
  function gameCardB(g, n) {
    const won = winnerSeats(g), lit = won.length ? won : g.drew.map(p => seatOf(g, p))
    const title = won.length ? `${esc(and(won.map(s => name(s.player))))} won` : 'Draw'
    const sub = won.length ? esc(won.map(s => decks[s.deck].name).join(' + ')) : `${esc(and(g.drew.map(name)))} drew`
    const beat = won.length ? `beat ${esc(and(losers(g).map(name)))}` : `out: ${esc(and(losers(g).map(name)))}`
    return `<article class="card-b${won.length ? '' : ' is-draw'}">
      <span class="banner">${art(lit.map(s => s.deck), 'wide')}<span class="badge">Game ${n + 1} · ${g.at}</span></span>
      <span class="body"><b>${won.length ? TROPHY : '<em>=</em>'}${title}</b><small class="deck">${sub}</small><small>${beat}</small><small class="tag">${PEOPLE}${g.teams ? 'Two-Headed Giant' : `${g.seats.length} players`}</small></span>
    </article>`
  }

  // ---------- Head to head, on Wren's page ----------
  const me = 'w'
  /** Per opponent: games where both sat on different sides, and who won those. Teammates in Two-Headed Giant don't count. */
  function headToHead() {
    const by = new Map()
    for (const g of all) {
      if (!seatOf(g, me)) continue
      const mates = g.teams?.find(team => team.includes(me)) ?? [me]
      for (const s of g.seats) {
        if (mates.includes(s.player)) continue
        const r = by.get(s.player) ?? { id: s.player, games: 0, mine: 0, theirs: 0 }
        r.games++
        if (g.won.includes(me)) r.mine++
        else if (g.won.includes(s.player)) r.theirs++
        by.set(s.player, r)
      }
    }
    return [...by.values()].map(r => ({ ...r, rest: r.games - r.mine - r.theirs })).sort((a, b) => b.games - a.games)
  }
  const QUESTION = 'When Wren and this player sit at the same table, who wins?'
  function playerTop() {
    return `<header class="top-bar"><span class="back">‹ Back</span><h2>Wren</h2></header>
      <p class="above">… the total, table sizes and decks stay above as today …</p>`
  }
  /** A: one sentence per opponent with a three-part bar: Wren's wins, theirs, and the rest (someone else won, or a draw). */
  function h2hA() {
    const rows = headToHead()
    return `<p class="explain">Version A · One row per opponent: how often they played, then a sentence and a bar in the same colours.</p>
      ${playerTop()}
      <h3 class="section">Head to head</h3>
      <p class="question">${QUESTION}</p>
      <ul class="h2h-a">${rows.map(r => `<li><button data-player="${r.id}">
        <span class="line"><b>${esc(name(r.id))}</b><span class="soft">${plural(r.games, 'game')} together</span>${CHEVRON}</span>
        <span class="bar" role="img" aria-label="Wren won ${r.mine}, ${name(r.id)} won ${r.theirs}, someone else ${r.rest}">
          <i class="mine" style="flex:${r.mine}"></i><i class="theirs" style="flex:${r.theirs}"></i><i class="rest" style="flex:${r.rest}"></i></span>
        <span class="words"><span><i class="dot mine"></i>Wren won <b>${r.mine}</b></span><span><i class="dot theirs"></i>${esc(name(r.id))} won <b>${r.theirs}</b></span><span><i class="dot rest"></i>someone else <b>${r.rest}</b></span></span>
      </button></li>`).join('')}</ul>
      <p class="foot">All of Wren's games. "Someone else" is a third player winning, or a draw. Teammates in Two-Headed Giant don't count.</p>`
  }
  /** B: the two people that stand out, then a compact score list. */
  function h2hB() {
    const rows = headToHead(), enough = rows.filter(r => r.games >= 5)
    // Nemesis: beats Wren by the most games; favourite victim: Wren beats them by the most.
    const nemesis = [...enough].sort((a, b) => (b.theirs - b.mine) - (a.theirs - a.mine) || b.theirs / b.games - a.theirs / a.games)[0]
    const victim = [...enough].sort((a, b) => (b.mine - b.theirs) - (a.mine - a.theirs) || b.mine / b.games - a.mine / a.games)[0]
    const pct = (n, d) => Math.round(n / d * 100)
    return `<p class="explain">Version B · First the two people who stand out, then everyone as a score: Wren's wins against theirs.</p>
      ${playerTop()}
      <h3 class="section">Head to head</h3>
      <p class="question">${QUESTION}</p>
      <div class="standouts">
        <div class="standout nemesis"><small>Nemesis</small><b>${esc(name(nemesis.id))}</b>
          <span>won <b>${nemesis.theirs}</b> of the ${nemesis.games} games they played with Wren (${pct(nemesis.theirs, nemesis.games)}%)</span>
          <span class="soft">Wren won ${nemesis.mine} of them</span></div>
        <div class="standout victim"><small>Favourite victim</small><b>${esc(name(victim.id))}</b>
          <span>Wren won <b>${victim.mine}</b> of the ${victim.games} games with ${esc(name(victim.id))} (${pct(victim.mine, victim.games)}%)</span>
          <span class="soft">${esc(name(victim.id))} won ${victim.theirs}</span></div>
      </div>
      <div class="score-head"><span>Opponent</span><span>Together</span><span>Wren : them</span></div>
      <ul class="h2h-b">${rows.map(r => `<li><button data-player="${r.id}">
        <b>${esc(name(r.id))}</b><span class="soft">${plural(r.games, 'game')}</span>
        <span class="score${r.mine > r.theirs ? ' ahead' : r.mine < r.theirs ? ' behind' : ''}"><b>${r.mine}</b> : <b>${r.theirs}</b></span>
      </button></li>`).join('')}</ul>
      <p class="foot">Score: the games Wren won against the games they won, when both played. The others went to a third player or were drawn. Nemesis: who beat Wren most often more than Wren beat them; favourite victim the other way round. Both need 5 games together.</p>`
  }

  // ---------- The page ----------
  const VIEWS = { 'games-a': ['Games A', gamesA], 'games-b': ['Games B', gamesB], 'h2h-a': ['Head A', h2hA], 'h2h-b': ['Head B', h2hB] }
  let view = new URLSearchParams(location.search).get('show')
  if (!VIEWS[view]) view = 'games-a'
  const switcher = document.querySelector('#switch'), main = document.querySelector('#view')
  function show() {
    switcher.innerHTML = Object.entries(VIEWS).map(([key, [label]]) => `<button data-view="${key}" aria-pressed="${key === view}">${label}</button>`).join('')
    const games = view.startsWith('games')
    main.innerHTML = `${games ? `<h1>Chronicle</h1><div class="views" aria-hidden="true"><span>Players</span><span>Decks</span><span class="on">Games</span></div>` : ''}${VIEWS[view][1]()}`
  }
  switcher.addEventListener('click', event => {
    const button = event.target.closest('[data-view]')
    if (button) { view = button.dataset.view; show(); scrollTo(0, 0) }
  })
  main.addEventListener('click', event => {
    const head = event.target.closest('[data-evening]')
    if (!head) return
    const k = Number(head.dataset.evening)
    openA.has(k) ? openA.delete(k) : openA.add(k)
    show()
  })
  show()
})()
