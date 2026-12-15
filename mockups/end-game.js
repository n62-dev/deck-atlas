// Mockup 5: the end of the game. Uses the game in 2-game.html and the windows of mockups 3 and 4.
// Full screen and upright, because the winner types here and the phone's keyboard is always upright.
ICONS.win = svg('<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 5 3.500 5M17 6h3c0 3-1 5-3.500 5M12 14v4M8 21h8M9 21l.500-3h5l.500 3"/>')
const KINDS = ['Combat damage', 'Commander damage', 'Other damage', 'Poison', 'Combo', 'Empty library', 'Card says “you win”', 'Gave up', 'Other']

let ended = null, changing = false                   // ended: the saved result
const sideOf = i => teams ? places[i].side : i
const joined = list => list.map(i => seats[i].name).join(teams && !ended?.draw.length ? ' + ' : ', ')
const stillIn = () => seats.filter(s => !s.out)
const askedOut = s => {
  const ok = s.ignored
  return !!reason(s) && !(ok && s.life >= ok.life && s.poison <= ok.poison && Math.max(...s.damage.flat()) <= ok.damage)
}

/** After every knock-out. Waits while the last player is still being asked "Out?": they may go out at the same time. */
function checkEnd() {
  const left = stillIn()
  if (!left.length) {
    const moment = Math.max(...seats.map(s => s.out.moment))
    return finish({ draw: seats.filter(s => s.out.moment === moment).map(s => s.i) }, 'knockout')
  }
  if (new Set(left.map(s => sideOf(s.i))).size === 1 && !left.some(askedOut)) finish({ winners: left.map(s => s.i) }, 'knockout')
}
/** The game is over: the clock stops and it is saved, before anyone has typed anything. */
function finish(result, cause) {
  closeWindow()
  ended = { winners: [], draw: [], move: '', kind: null, notes: '', turns: turn, ms: Date.now() - startedAt, cause, ...result }
  if (cause === 'knockout' && !ended.draw.length) ended.kind = guessKind()
  changing = false
  saveResult(); buildEnd()
  // The tap that ended the game must not land on this screen too.
  const el = document.querySelector('#end')
  el.scrollTop = 0; el.style.pointerEvents = 'none'
  setTimeout(() => { el.style.pointerEvents = '' }, 400)
}
/** Only what the last knock-out says for certain. "0 life" can be combat, a spell or a combo, so that stays open. */
function guessKind() {
  const how = seats.filter(s => s.out).sort((a, b) => b.out.order - a.out.order)[0]?.out.how ?? ''
  return /poison/.test(how) ? 'Poison' : /commander/.test(how) ? 'Commander damage' : how === 'empty library' ? 'Empty library' : how === 'gave up' ? 'Gave up' : null
}
const saveResult = () => sessionStorage.setItem('mockup-result', JSON.stringify(ended))

/** First to go out is last. Whoever was still in when someone won shares second place. */
function finalPlaces() {
  const top = ended.draw.length ? ended.draw : ended.winners
  const rank = s => top.includes(s.i) ? Infinity : s.out ? s.out.order : 1e9
  const sides = [...new Map(seats.map(s => [sideOf(s.i), rank(s)])).values()]
  return seats.map(s => ({ s, top: top.includes(s.i), place: 1 + sides.filter(r => r > rank(s)).length, shared: sides.filter(r => r === rank(s)).length > 1 }))
    .sort((a, b) => a.place - b.place)
}
const duration = ms => { const m = Math.round(ms / 60_000); return m < 1 ? 'under a minute' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min` }
/** Small facts, each only when there is something to tell. */
function facts() {
  const best = (list, key) => list.reduce((a, b) => b[key] > (a?.[key] ?? 0) ? b : a, null)
  const slow = best(history, 'took'), hit = best(history, 'loss')
  const dealt = best(seats.flatMap(o => o.tax.map((_, k) => ({ name: commanderName(o, k), total: seats.reduce((sum, s) => sum + s.damage[o.i][k], 0) }))), 'total')
  return [slow?.took >= 60_000 && ['Longest turn', teamName(slow.who), duration(slow.took)],
    hit && ['Biggest hit', hit.whom, `−${hit.loss}`],
    dealt && ['Commander damage dealt', dealt.name, dealt.total]].filter(Boolean)
}

function buildEnd() {
  const el = document.querySelector('#end'), draw = ended.draw.length > 0
  const top = draw ? ended.draw : ended.winners
  const decks = draw ? '' : top.map(i => seats[i].deck).filter(Boolean).join(' · ')
  const sides = [...new Map(seats.map(s => [sideOf(s.i), mates(s.i)])).values()]
  const list = facts()
  el.hidden = false
  el.innerHTML = `<div class="end-page">
    <header><h1>${draw ? 'Draw' : `${esc(joined(top))} ${top.length > 1 ? 'win' : 'wins'}`}</h1>
      <p>${esc(draw ? joined(top) : decks)}</p>
      ${changing ? `<div class="end-change"><p>Tap who won. More than one means a draw.</p><div class="end-chips">${sides.map(side =>
        `<button data-end="side" data-i="${side[0].i}" aria-pressed="${top.includes(side[0].i)}">${esc(side.map(s => s.name).join(' + '))}</button>`).join('')}</div>
        <button class="end-link" data-end="changed">Close</button></div>` : '<button class="end-link" data-end="change">Change result</button>'}</header>

    <label class="end-label" for="end-move">${draw ? 'How did it end?' : `${esc(joined(top))}, what was the winning move?`}</label>
    <input id="end-move" maxlength="200" autocomplete="off" enterkeyhint="done" placeholder="10 copies of Lightning Strike" value="${esc(ended.move)}">
    <div class="end-chips" role="group" aria-label="Type of the final move, optional">${KINDS.map(kind =>
      `<button data-end="kind" data-kind="${kind}" aria-pressed="${kind === ended.kind}">${kind}</button>`).join('')}</div>

    <h2>Places</h2>
    <ol class="end-places">${finalPlaces().map(({ s, top, place, shared }) => `<li class="${top ? 'top' : ''}"><b>${top && draw ? '=' : ordinal(place)}</b>
      <span><strong>${esc(s.name)}</strong><small>${esc(s.deck ?? 'no deck yet')}</small></span>
      <em>${top ? (draw ? 'draw' : `${s.life} life left`) : s.out ? `${ICONS[causeOf(s.out.how).icon]}${esc(s.out.how)}<br>turn ${s.out.turn}` : `still in${shared ? ',<br>shared place' : ''}`}</em></li>`).join('')}</ol>

    <h2>The game</h2>
    <div class="end-facts"><div><small>Length</small><b>${duration(ended.ms)}</b></div>
      <div class="turns"><small>Turns</small><span><button data-end="turns" data-by="-1" aria-label="One turn less">−</button><b>${ended.turns}</b><button data-end="turns" data-by="1" aria-label="One turn more">+</button></span></div>
      ${list.map(([title, who, value]) => `<div><small>${title}</small><b>${value}</b><small>${esc(who)}</small></div>`).join('')}</div>

    <label class="end-label" for="end-notes">Description <small>optional</small></label>
    <textarea id="end-notes" rows="3" maxlength="2000" placeholder="What made this game worth remembering?">${esc(ended.notes)}</textarea>
  </div>
  <footer><button data-end="back">Back to game</button><span role="status">Saved</span><button class="main" data-end="done">Done</button></footer>`
}

const END = {
  change: () => { changing = true },
  changed: () => { changing = false },
  side: d => {
    const side = mates(Number(d.i)).map(s => s.i), now = ended.draw.length ? ended.draw : ended.winners
    const next = now.includes(side[0]) ? now.filter(i => !side.includes(i)) : [...now, ...side]
    if (!next.length) return
    const draw = new Set(next.map(sideOf)).size > 1
    Object.assign(ended, { winners: draw ? [] : next, draw: draw ? next : [] })
  },
  kind: d => { ended.kind = ended.kind === d.kind ? null : d.kind },
  turns: d => { ended.turns = Math.max(1, ended.turns + Number(d.by)) },
}
function backToGame() {
  const { cause } = ended
  ended = null
  sessionStorage.removeItem('mockup-result')
  document.querySelector('#end').hidden = true
  if (cause === 'knockout') undo()
}
/** The start screen comes back with the same table. */
function toStart() { sessionStorage.setItem('mockup-game', JSON.stringify({ ...setup, look })); location.href = '1-start.html' }

/** The menu's "End game": for a draw, or when the winner doesn't do it themselves. */
function endMenuHtml() {
  const sides = [...new Map(stillIn().map(s => [sideOf(s.i), s])).values()]
  return `<div class="pw-panel"><h3>Who won?</h3>
    <div class="pw-row">${sides.map(s => `<button class="pw-pill" data-pw="end-won" data-i="${s.i}">${esc(mates(s.i).map(m => m.name).join(' + '))}</button>`).join('')}</div>
    <div class="pw-row"><button class="pw-pill" data-pw="menu">Keep playing</button>${sides.length > 1 ? '<button class="pw-pill" data-pw="end-draw">Draw for everyone still in</button>' : ''}</div></div>`
}
const winHtml = s => `<div class="pw-panel"><h3>${esc(mates(s.i).map(m => m.name).join(' + '))} ${teams ? 'win' : 'wins'} the game?</h3><p>The game ends for everyone.</p>
  <div class="pw-row"><button class="pw-pill" data-pw="back">Not yet</button><button class="pw-pill main" data-pw="win-yes">Yes, ${teams ? 'we' : 'I'} won</button></div></div>`
Object.assign(PW, {
  win: () => { panel = { kind: 'win' }; buildWindow() },
  'win-yes': () => finish({ winners: mates(openFor).map(m => m.i) }, 'win'),
  end: () => openMenu('end'),
  'end-won': d => finish({ winners: mates(Number(d.i)).map(m => m.i) }, 'menu'),
  'end-draw': () => finish({ draw: stillIn().map(s => s.i) }, 'menu'),
})

function startEnd() {
  const el = document.querySelector('#end')
  el.addEventListener('click', event => {
    event.stopPropagation()
    const button = event.target.closest('button'), key = button?.dataset.end
    if (!key) return
    if (key === 'done') return toStart()
    if (key === 'back') return backToGame()
    END[key](button.dataset)
    saveResult()
    const at = el.scrollTop
    buildEnd(); el.scrollTop = at
  })
  el.addEventListener('input', event => {
    ended[event.target.id === 'end-move' ? 'move' : 'notes'] = event.target.value
    saveResult()
  })
}
