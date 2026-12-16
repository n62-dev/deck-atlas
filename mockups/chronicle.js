// The Chronicle area: Players | Decks | Games. The ranking with its two filters, and the list of games by night.
// The player page and a game's page are in chronicle-pages.js. Every game was played in Battlefield (or comes from the old page); there is no adding one here.
// Every number comes from ExampleGroup, which uses the formula of src/core/ranking.ts.
const Chronicle = (() => {
  const { esc } = AreaKit
  const state = { view: 'players', sides: null, year: null, open: null }
  let root, group, shown

  // ---------- Counting: choose results, then count ----------
  const yearOf = time => new Date(time).getFullYear()
  const pick = (list, { sides, year }) => list.filter(r => (!sides || r.sides === sides) && (!year || yearOf(r.playedAt) === year))
  const percent = ExampleGroup.percent
  /** One row per key. With 5 games a row has a place: the higher percentage as shown first; at the same percentage, fewer games first.
   *  Only the same percentage and the same number of games share a place, and the next one is skipped: 1, 1, 3. */
  function ranking(list, keyOf, table = 4) {
    const by = new Map()
    for (const r of list) by.set(keyOf(r), [...(by.get(keyOf(r)) ?? []), r])
    const rows = [...by].map(([id, rs]) => ({ id, ...ExampleGroup.record(rs, table) }))
    const shown = r => Math.round(r.rate * 100)
    const ranked = rows.filter(r => r.enough).sort((a, b) => shown(b) - shown(a) || a.games - b.games || b.rate - a.rate)
    ranked.forEach((r, i) => { const before = ranked[i - 1]; r.place = before && shown(before) === shown(r) && before.games === r.games ? before.place : i + 1 })
    return { ranked, few: rows.filter(r => !r.enough).sort((a, b) => b.wins - a.wins || b.games - a.games) }
  }
  const ownDecks = list => list.filter(r => r.owner === r.player)
  const ordinal = n => `${n}${[, 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th'}`

  // ---------- Nights: a night runs until 6 in the morning ----------
  const nightOf = time => { const d = new Date(time - 6 * 3600000); return new Date(d.getFullYear(), d.getMonth(), d.getDate()) }
  const part = (date, what) => date.toLocaleDateString('en-GB', { [what]: 'short' })
  /** "Fri 11 Dec", or "Fri 11 Dec 2026" */
  const day = (date, year) => `${part(date, 'weekday')} ${date.getDate()} ${part(date, 'month')}${year ? ` ${date.getFullYear()}` : ''}`
  function nights() {
    const by = new Map()
    for (const g of [...group.games].sort((a, b) => a.playedAt - b.playedAt)) {
      const key = nightOf(g.playedAt).getTime()
      by.set(key, [...(by.get(key) ?? []), g])
    }
    return [...by].sort((a, b) => b[0] - a[0]).map(([key, games]) => ({ key: String(key), date: new Date(key), games }))
  }
  const name = id => ExampleGroup.playerName(group, id)
  /** "Wren, Tobin and Isolde" */
  const and = list => list.reduce((text, n, i) => i === 0 ? n : `${text}${i === list.length - 1 ? ' and ' : ', '}${n}`, '')
  const names = ids => and(ids.map(name))
  const sideOf = (game, side) => game.seats.filter(s => s.side === side).map(s => s.player)
  /** "Fenn 2 · Wren 1 · 1 draw": the wins of one night. */
  function winsOf(games) {
    const wins = new Map(); let draws = 0
    for (const g of games) {
      if (g.winners.length > 1) draws++
      else for (const p of sideOf(g, g.winners[0])) wins.set(p, (wins.get(p) ?? 0) + 1)
    }
    return [...[...wins].sort((a, b) => b[1] - a[1]).map(([p, n]) => `<span>${esc(name(p))} <b>${n}</b></span>`),
      ...draws ? [`<span>${draws} ${draws > 1 ? 'draws' : 'draw'}</span>`] : []].join('')
  }
  /** One line of a game: who won, with which deck, against whom. */
  function gameLine(g) {
    const deck = id => ExampleGroup.deckName(group.decks.find(d => d.id === id))
    const won = g.winners.length === 1 ? g.seats.filter(s => s.side === g.winners[0]) : []
    const others = g.seats.filter(s => !won.includes(s)).map(s => s.player)
    const head = won.length ? `${esc(names(won.map(s => s.player)))} won` : 'Draw'
    const small = won.length ? `${esc(won.map(s => deck(s.deck)).join(' + '))} · against ${esc(names(others))}` : esc(names(others))
    return `<button class="game" data-game="${g.id}"><span class="what"><b>${head}</b><small>${small}</small></span>
      <span class="size">${g.type === 'two-headed-giant' ? '2 vs 2' : `${g.seats.length} players`}</span></button>`
  }

  // ---------- Drawing ----------
  function render() {
    group = ExampleGroup.current()
    if (shown !== group.kind) Object.assign(state, { sides: null, year: null, open: null })
    shown = group.kind
    const n = group.games.length, count = nights().length
    root.innerHTML = `<div class="page chronicle"><div class="top"><div><h1>Chronicle</h1><p>${n ? `${n} ${n === 1 ? 'game' : 'games'} on ${count} ${count === 1 ? 'night' : 'nights'}` : 'The games of your group'}</p></div>
      </div>
      ${n ? `<div class="seg views" role="group" aria-label="Show"><button data-view="players">Players</button><button data-view="decks">Decks</button><button data-view="games">Games</button></div><div class="body"></div>`
        : '<div class="empty"><h2>No games yet</h2><p>Games played in Battlefield show up here, with the ranking.</p></div>'}</div>`
    if (n) update()
  }
  function update() {
    for (const b of root.querySelector('.views').children) b.setAttribute('aria-pressed', b.dataset.view === state.view)
    root.querySelector('.body').innerHTML = state.view === 'games' ? gamesHtml() : rankingHtml()
  }
  function filtersHtml(all) {
    const sizes = [...new Set(all.map(r => r.sides))].sort((a, b) => a - b), years = [...new Set(group.games.map(g => yearOf(g.playedAt)))].sort((a, b) => b - a)
    const chip = (kind, value, label) => `<button class="chip" aria-pressed="${state[kind] === value}" data-${kind}="${value ?? ''}">${label}</button>`
    return `<div class="chips" aria-label="Table size">${chip('sides', null, 'All tables')}${sizes.map(n => chip('sides', n, `Table of ${n}`)).join('')}</div>
      ${years.length > 1 ? `<div class="chips" aria-label="Year">${chip('year', null, 'All years')}${years.map(y => chip('year', y, y)).join('')}</div>` : ''}`
  }
  function rankingHtml() {
    const all = ExampleGroup.results(group), decks = state.view === 'decks'
    const table = state.sides ?? 4, chosen = pick(decks ? ownDecks(all) : all, state)
    const { ranked, few } = ranking(chosen, r => decks ? r.deck : r.player, table)
    const row = r => {
      const deck = decks && group.decks.find(d => d.id === r.id), mine = decks ? deck.player === group.me : r.id === group.me
      return `<button class="rank ${mine ? 'me' : ''}" data-${decks ? 'deck' : 'player'}="${r.id}"><i>${r.place ?? ''}</i>${decks ? Decks.art(deck, 'small') : ''}
        <span class="who"><b>${esc(decks ? ExampleGroup.deckName(deck) : name(r.id))}</b>${decks ? `<small>${esc(name(deck.player))}</small>` : mine ? '<small>you</small>' : ''}</span>
        <span class="pct">${r.place ? percent(r.rate) : ''}</span><span class="rec">${r.wins} of ${r.games}</span></button>`
    }
    return `${filtersHtml(all)}
      <div class="rank-head"><span>${state.sides ? `Win rate at tables of ${table}` : 'Win rate at a table of 4'}</span><button class="ask" data-explain aria-label="How the number works">?</button></div>
      ${ranked.length ? `<div class="ranks">${ranked.map(row).join('')}</div>` : `<p class="none">Nobody has 5 games ${state.sides || state.year ? 'with this choice' : 'yet'}.</p>`}
      ${few.length ? `<h3>Fewer than 5 games</h3><div class="ranks few">${few.map(row).join('')}</div>` : ''}
      <p class="luck">After few games, one evening can swap places.</p>`
  }
  function gamesHtml() {
    const list = nights(), years = new Set(list.map(n => n.date.getFullYear())).size > 1
    return `<div class="nights">${list.map((n, i) => {
      const open = state.open === n.key, year = years && (i === 0 || list[i - 1].date.getFullYear() !== n.date.getFullYear())
      return `${year ? `<h3>${n.date.getFullYear()}</h3>` : ''}<div class="night ${open ? 'open' : ''}">
        <button class="night-head" data-night="${n.key}" aria-expanded="${open}"><span class="when"><b>${day(n.date)}</b><small>${n.games.length} ${n.games.length === 1 ? 'game' : 'games'}</small></span>
          <span class="wins">${winsOf(n.games)}</span></button>
        ${open ? `<div class="night-games">${n.games.map(gameLine).join('')}</div>` : ''}</div>`
    }).join('')}</div>`
  }

  // ---------- The number, explained, with your own games ----------
  function explain() {
    const mine = ExampleGroup.results(group).filter(r => r.player === group.me), r = ExampleGroup.record(mine)
    const s = r.rate / (1 - r.rate) * 3, sizes = [...new Set(mine.map(x => x.sides))].sort()
    const at = n => mine.filter(x => x.sides === n).length, chance = n => s / (s + n - 1)
    const example = r.games && r.wins && r.wins < r.games ? `<div class="card"><p><b>You</b> won ${r.wins} of ${r.games} games: ${sizes.map(n => `${at(n)} at tables of ${n}`).join(', ')}.</p>
      <p>${percent(r.rate)} at a table of 4 is ${sizes.map(n => `${percent(chance(n))} at ${n}`).join(', ')}. So you would expect
      ${sizes.map(n => `${at(n)} × ${percent(chance(n))}`).join(' + ')} = ${r.wins} wins. That matches, so your number is ${percent(r.rate)}. Wins ÷ games would say ${percent(r.wins / r.games)}.</p></div>` : ''
    AreaKit.openSub(root, 'The number', `<div class="explain">
      <p><b>Win rate at a table of 4.</b> Winning at a table of 3 is easier than at a table of 4, so every game counts at its size: 50% at tables of 3 is as good as 40% at a table of 4.
      With one table size chosen, it is the plain win rate.</p>
      <table class="same"><caption>The same strength</caption><tr><th>Table of 4</th><td>20%</td><td>25%</td><td>40%</td></tr><tr><th>Table of 2</th><td>43%</td><td>50%</td><td>67%</td></tr><tr><th>Table of 3</th><td>27%</td><td>33%</td><td>50%</td></tr><tr><th>Table of 5</th><td>16%</td><td>20%</td><td>33%</td></tr></table>
      ${example}
      <p><b>Beside it</b> is the real record: 7 of 16 means 7 wins in 16 games.</p>
      <p><b>A place needs 5 games.</b> At the same percentage, fewer games come first. Draws don't count.</p>
      <p><b>A deck</b> counts only the games its owner played with it. Others who played it are on the deck’s page.</p>
      <p><b>Luck.</b> After 16 games, luck alone often makes gaps as big as the real ones. One evening can swap places.</p></div>`)
  }

  // ---------- Doing things ----------
  const changed = () => render()
  function mount(el) {
    root = el
    render()
    addEventListener('looks', () => { if (shown !== LOOKS.group) render() })
    root.addEventListener('click', event => {
      if (event.target.closest('.sub')) return                     // pages on top handle their own taps
      const get = key => event.target.closest(`[data-${key}]`)?.dataset[key]
      const view = get('view'), sides = get('sides'), year = get('year'), night = get('night')
      if (view) { state.view = view; update() }
      else if (sides !== undefined) { state.sides = Number(sides) || null; update() }
      else if (year !== undefined) { state.year = Number(year) || null; update() }
      else if (night) { state.open = state.open === night ? null : night; update() }
      else if (get('explain') !== undefined) explain()
      else if (get('player')) ChroniclePages.player(root, get('player'))
      else if (get('deck')) DeckPage.open(root, get('deck'), { changed })
      else if (get('game')) ChroniclePages.game(root, get('game'))
    })
  }
  return { mount, ranking, ordinal, nightOf, day, names }
})()
MOUNT.chronicle = Chronicle.mount
