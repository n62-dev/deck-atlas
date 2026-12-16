// Chronicle's pages on top of the area: a player, and one game. Pages always show all games; the filters are for the two lists only.
const ChroniclePages = (() => {
  const { esc } = AreaKit
  const percent = ExampleGroup.percent
  const deckOf = (group, id) => group.decks.find(d => d.id === id)

  /** Taps on a page: a player, a deck or a game open their own page on top. */
  function links(area, el) {
    el.addEventListener('click', event => {
      const get = key => event.target.closest(`[data-${key}]`)?.dataset[key]
      if (get('player')) player(area, get('player'))
      else if (get('deck')) DeckPage.open(area, get('deck'), { changed: () => {} })
    })
  }
  const numbers = r => r.enough ? `<span class="pct">${percent(r.rate)}</span><span class="rec">${r.wins} of ${r.games}</span>` : `<span class="pct"></span><span class="rec">${r.wins} of ${r.games}</span>`

  // ---------- A player: with which decks, at which table sizes, against whom ----------
  function player(area, id) {
    const group = ExampleGroup.current(), all = ExampleGroup.results(group), mine = all.filter(r => r.player === id)
    const total = ExampleGroup.record(mine), place = Chronicle.ranking(all, r => r.player).ranked.find(r => r.id === id)?.place
    const sizes = [...new Set(mine.map(r => r.sides))].sort((a, b) => a - b)
    const deckRow = (deckId, list, showOwner) => {
      const deck = deckOf(group, deckId), r = ExampleGroup.record(list)
      return `<button class="rank" data-deck="${deckId}">${Decks.art(deck, 'small')}<span class="who"><b>${esc(ExampleGroup.deckName(deck))}</b>${showOwner ? `<small>${esc(ExampleGroup.playerName(group, deck.player))}’s</small>` : ''}</span>
        ${r.games ? numbers(r) : '<span class="pct"></span><span class="rec soft">No games</span>'}</button>`
    }
    const own = group.decks.filter(d => d.player === id).map(d => [d.id, mine.filter(r => r.deck === d.id)]).sort((a, b) => b[1].length - a[1].length)
    const borrowed = [...Map.groupBy(mine.filter(r => r.owner !== r.player), r => r.deck)].sort((a, b) => b[1].length - a[1].length)

    // Against: every game both played, how many each of them won. A teammate isn't an opponent.
    const byGame = Map.groupBy(all, r => r.game), against = new Map()
    for (const r of mine) for (const o of byGame.get(r.game)) {
      if (o.side === r.side) continue
      const v = against.get(o.player) ?? { games: 0, me: 0, they: 0 }
      v.games++; v.me += r.won; v.they += o.won
      against.set(o.player, v)
    }
    const name = ExampleGroup.playerName(group, id)
    const el = AreaKit.openSub(area, name, `
      <div class="card total">${!total.games ? '<p class="none-yet">No games yet.</p>'
        : total.enough ? `<div><p class="big-number">${percent(total.rate)}</p><p class="hint">at a table of 4 · ${total.wins} of ${total.games} games</p></div><p class="place">${Chronicle.ordinal(place)}<small>place</small></p>`
          : `<div><p class="big-number">${total.wins} of ${total.games}</p><p class="hint">games won. A place needs 5 games.</p></div>`}</div>
      ${sizes.length ? `<h3>Table size</h3><div class="ranks">${sizes.map(n => {
        const r = ExampleGroup.record(mine.filter(x => x.sides === n), n)
        return `<div class="rank"><span class="who"><b>Table of ${n}</b></span>${numbers(r)}</div>`
      }).join('')}</div>` : ''}
      <h3>Own decks</h3>${own.length ? `<div class="ranks">${own.map(([d, list]) => deckRow(d, list, false)).join('')}</div>` : '<p class="none">No decks of their own.</p>'}
      ${borrowed.length ? `<h3>Borrowed decks</h3><div class="ranks">${borrowed.map(([d, list]) => deckRow(d, list, true)).join('')}</div>` : ''}
      ${against.size ? `<h3>Against</h3><div class="against"><div class="vs head"><span></span><span>games</span><span>${esc(name)}</span><span>they</span></div>
        ${[...against].sort((a, b) => b[1].games - a[1].games).map(([p, v]) => `<button class="vs" data-player="${p}"><b>${esc(ExampleGroup.playerName(group, p))}</b><span>${v.games}</span><span>${v.me}</span><span>${v.they}</span></button>`).join('')}</div>` : ''}`)
    links(area, el)
  }

  // ---------- One game ----------
  const time = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const TYPES = { 'two-headed-giant': 'Two-Headed Giant', duel: 'Duel' }

  function game(area, id) {
    const group = ExampleGroup.current(), g = group.games.find(x => x.id === id), d = GameDetails.of(g), places = GameDetails.places(g)
    const won = g.winners.length === 1 ? g.seats.filter(s => s.side === g.winners[0]) : [], draw = g.winners.length > 1
    const deckName = s => ExampleGroup.deckName(deckOf(group, s.deck))
    const meta = [TYPES[g.type] ?? 'Free-for-all', `${g.seats.length} players`, d.turns && `${d.turns} turns`, d.live && `${time(g.playedAt)} to ${time(d.endedAt)}`].filter(Boolean).join(' · ')
    const order = g.seats.map((s, i) => i).sort((a, b) => places ? places[a] - places[b] : g.winners.includes(g.seats[b].side) - g.winners.includes(g.seats[a].side))
    const row = i => {
      const s = g.seats[i], deck = deckOf(group, s.deck), out = d.outs?.find(o => o.seat === i), isWinner = g.winners.includes(s.side)
      const end = isWinner ? (draw ? 'draw' : 'won') : out ? `out on turn ${out.turn}<br>${GameDetails.OUTS[out.how]}` : ''
      return `<div class="seat-row ${isWinner && !draw ? 'winner' : ''}"><i>${places ? (draw && isWinner ? '=' : Chronicle.ordinal(places[i])) : ''}</i>
        <span class="who"><button data-player="${s.player}">${esc(ExampleGroup.playerName(group, s.player))}</button>
        <button data-deck="${s.deck}">${esc(deckName(s))}${deck.player !== s.player ? ` <small>· ${esc(ExampleGroup.playerName(group, deck.player))}’s</small>` : ''}</button></span>
        <em>${end}</em></div>`
    }
    const el = AreaKit.openSub(area, Chronicle.day(Chronicle.nightOf(g.playedAt), true), `
      <div class="card outcome"><p class="result">${won.length ? `${esc(Chronicle.names(won.map(s => s.player)))} won` : 'Draw'}</p>
        <p class="hint">${won.length ? `with ${esc(won.map(deckName).join(' and '))}` : `between ${esc(Chronicle.names(g.seats.filter(s => g.winners.includes(s.side)).map(s => s.player)))}`}</p>
        <p class="meta">${meta}</p></div>
      <h3>${places ? 'Places' : 'Players'}</h3><div class="seats">${order.map(row).join('')}</div>
      <h3>${draw ? 'How did it end?' : 'Winning move'}</h3><div class="card" data-part="move"></div>
      <h3>Note</h3><div class="card" data-part="note"></div>
      <p class="hint final">Players, decks and the winner can’t be changed once a game is saved.</p>`)
    links(area, el)

    // Only the winning move, its type and the note can still change, by anyone.
    const parts = {
      move: editing => editing ? `<input class="field" id="g-move" maxlength="200" placeholder="10 copies of Lightning Strike" value="${esc(d.move)}">
          <div class="chips wrap types">${Object.entries(GameDetails.MOVE_TYPES).map(([k, label]) => `<button class="chip" data-type="${k}" aria-pressed="${d.moveType === k}">${label}</button>`).join('')}</div>`
        : d.move || d.moveType ? `<p class="text">${esc(d.move || '')}</p>${d.moveType ? `<span class="tag">${GameDetails.MOVE_TYPES[d.moveType]}</span>` : ''}` : '<p class="none-yet">Not written down.</p>',
      note: editing => editing ? `<textarea class="field" id="g-note" rows="3" maxlength="500">${esc(g.note || '')}</textarea>`
        : g.note ? `<p class="text">${esc(g.note)}</p>` : '<p class="none-yet">No note.</p>',
    }
    const draft = {}
    function show(part, editing) {
      const box = el.querySelector(`[data-part=${part}]`)
      if (!box) return
      box.innerHTML = parts[part](editing) + (editing ? `<div class="card-actions"><button class="btn quiet" data-cancel="${part}">Cancel</button><button class="btn primary" data-keep="${part}">Save</button></div>`
        : `<button class="link change" data-change="${part}">${(part === 'move' ? d.move || d.moveType : g.note) ? 'Change' : 'Add'}</button>`)
      if (editing) { draft.type = d.moveType; box.querySelector('.field').focus() }
    }
    el.addEventListener('click', event => {
      const get = key => event.target.closest(`[data-${key}]`)?.dataset[key]
      if (get('change')) show(get('change'), true)
      else if (get('cancel')) show(get('cancel'), false)
      else if (get('type')) { draft.type = draft.type === get('type') ? null : get('type'); for (const c of el.querySelectorAll('[data-type]')) c.setAttribute('aria-pressed', c.dataset.type === draft.type) }
      else if (get('keep') === 'move') { d.move = el.querySelector('#g-move').value.trim(); d.moveType = draft.type; show('move', false); AreaKit.toast('Saved') }
      else if (get('keep') === 'note') { g.note = el.querySelector('#g-note').value.trim(); show('note', false); AreaKit.toast('Saved') }
    })
    show('move', false); show('note', false)
  }

  return { player, game }
})()
