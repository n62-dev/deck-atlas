// Mockup 3: the player window. Uses the game in 2-game.html (seats, history, show, presses ...).
const svg = inner => `<svg viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`
const ICONS = {
  monarch: svg('<path d="M4 18h16M4 15 3 6l5 4 4-6 4 6 5-4-1 9z"/>'),
  initiative: svg('<path d="M5 21V10a7 7 0 0 1 14 0v11M3 21h18M10 21v-9h4v9"/>'),
  ascend: svg('<path d="M3 21h18M5 21V11h4v10M9 21V5l3-2 3 2v16M15 21v-8h4v8"/>'),
  day: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'),
  night: svg('<path d="M20 14A8.500 8.500 0 1 1 10 4a7 7 0 0 0 10 10z"/>'),
  energy: svg('<path d="M13 2 5 14h6l-1 8 8-12h-6z"/>'),
  experience: svg('<path d="m12 3 2.700 5.800 6.300.800-4.600 4.300 1.200 6.200-5.600-3.100-5.600 3.100 1.200-6.200L3 9.600l6.300-.800z"/>'),
  treasure: svg('<path d="M6 4h12l4 6-10 11L2 10zM2 10h20M9 10l3 11 3-11"/>'),
  rad: svg('<circle cx="12" cy="12" r="1.500"/><path d="M9.500 7.700 7 3.300a10 10 0 0 1 10 0l-2.500 4.400a5 5 0 0 0-5 0zM7 12H2a10 10 0 0 0 5 8.700l2.500-4.400A5 5 0 0 1 7 12zM17 12h5a10 10 0 0 1-5 8.700l-2.500-4.400A5 5 0 0 0 17 12z"/>'),
  poison: svg('<path d="M12 3c4 5 6.500 8 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 11 8 8 12 3z"/>'),
  tax: svg('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'),
  out: svg('<path d="M5 14a8 8 0 1 1 14 0v3h-3v4H8v-4H5zM9 12h.01M15 12h.01"/>'),
}
const COUNTERS = ['energy', 'experience', 'treasure', 'rad']
const label = word => word[0].toUpperCase() + word.slice(1)

/** The part of the game that only this window changes. */
const extras = { monarch: null, initiative: null, sky: null }
function freshExtras(s) { Object.assign(s, { ascend: false, energy: 0, experience: 0, treasure: 0, rad: 0, tax: Array(s.commanders).fill(0) }) }
const commanderName = (s, k) => s.commanders === 1 ? s.name : (s.deck?.split(' + ')[k] ?? `Commander ${k + 1}`).split(/[ ,]/)[0]

// ---------- Changing things ----------
const runs = new Map()
/** Quick taps on the same number become one change. If they cancel out, nothing is left in the history. */
function tally(key, by, apply, text, hit) {
  let run = runs.get(key)
  if (!run) {
    run = { total: 0 }
    run.entry = { turn, whom: hit, get loss() { return hit ? run.total : 0 }, get text() { return text(run.total) }, undo: () => apply(-run.total) }
    history.push(run.entry)
    runs.set(key, run)
  }
  apply(by)
  run.total += by
  clearTimeout(run.timer)
  const end = () => { runs.delete(key); if (!run.total && history.includes(run.entry)) history.splice(history.indexOf(run.entry), 1) }
  run.timer = setTimeout(end, 1800)
  show()
}
const forgetRuns = () => { for (const run of runs.values()) clearTimeout(run.timer); runs.clear() }

/** Every number in the window: how to read it, what one tap adds, and what a change does. */
function number(i, kind, j, k) {
  const s = seats[i]
  if (kind === 'damage') return {
    title: `Commander damage from ${commanderName(seats[j], k)}`, step: 1, read: () => s.damage[j][k], note: () => `${s.life} life left`,
    add: by => tally(`d${i}/${j}/${k}`, by, n => { s.damage[j][k] += n; for (const m of mates(i)) { loseLife(m, n); m.run = null } },
      total => `${s.name}: ${signed(total)} commander damage from ${commanderName(seats[j], k)}`, s.name) }
  if (kind === 'tax') return {
    title: s.commanders === 2 ? `Commander tax for ${commanderName(s, k)}` : 'Commander tax', step: 2, read: () => s.tax[k], note: () => 'extra mana to cast it next time',
    add: by => tally(`t${i}/${k}`, by, n => { s.tax[k] += n }, total => `${s.name}: ${signed(total)} commander tax`) }
  const group = kind === 'poison' ? mates(i) : [s]
  return { title: label(kind), step: 1, read: () => s[kind], note: () => '',
    add: by => tally(`${kind}${i}`, by, n => { for (const m of group) m[kind] += n }, total => `${s.name}: ${signed(total)} ${kind}`) }
}
/** Never below zero. */
const change = (n, by) => { const real = Math.max(by, -n.read()); if (real) n.add(real) }

function setExtra(key, value, text) {
  const was = extras[key]
  extras[key] = value
  record(text, () => { extras[key] = was })
  show()
}

// ---------- The window ----------
let openFor = null, panel = null
function openWindow(i) { openFor = i; panel = null; buildWindow() }
function closeWindow() { openFor = null; panel = null; menu = null; document.querySelector('#pw-shade').hidden = true; show() }

function buildWindow() {
  const s = seats[openFor], shade = document.querySelector('#pw-shade')
  shade.hidden = false
  shade.innerHTML = `<div id="pw" role="dialog" aria-modal="true" aria-label="${esc(s.name)}" data-side="${places[openFor].side}" tabindex="-1">
    <div class="pw-head"><h2>${esc(s.name)}</h2><p>${panel ? '' : 'Tap adds, hold to correct'}</p><button data-pw="close" aria-label="Close">${X}</button></div>
    <div class="pw-body">${panel ? panelHtml(s) : mainHtml(s)}</div></div>`
  refreshWindow()
  shade.firstElementChild.focus()
}
function mainHtml(s) {
  const place = (o, j) => j === s.i
    ? `<div class="pw-me" style="grid-area:${miniPlace(s.i, j)}"><b data-life></b><small>me</small></div>`
    : `<div class="pw-place" data-j="${j}" style="grid-area:${miniPlace(s.i, j)}">${o.damage[j].map((_, k) =>
      `<button data-pw="number" data-kind="damage" data-j="${j}" data-k="${k}"><b></b><small>${esc(commanderName(o, k))}</small></button>`).join('')}</div>`
  const marker = key => `<button data-pw="${key}"><span class="value"></span><small></small><i></i></button>`
  const counter = (kind, name, k = 0, icon = kind) => `<button data-pw="number" data-kind="${kind}" data-k="${k}"><span class="value">${ICONS[icon]}<b></b></span><small>${esc(name)}</small></button>`
  return `<div class="pw-field">${seats.map(place).join('')}</div>
    <div class="pw-counters ${s.commanders === 2 ? 'five' : ''}">${['monarch', 'initiative', 'ascend', 'sky'].map(marker).join('')}
      ${COUNTERS.map(kind => counter(kind, label(kind))).join('')}
      ${counter('poison', 'Poison')}${s.tax.map((_, k) => counter('tax', s.commanders === 2 ? `Tax ${commanderName(s, k)}` : 'Tax', k)).join('')}
      <button data-pw="out"><span class="value">${ICONS.out}</span><small>K.O.</small></button>
      <button data-pw="win"><span class="value">${ICONS.win}</span><small>${teams ? 'We win' : 'I win'}</small></button></div>`
}
function panelHtml(s) {
  if (panel.kind === 'win') return winHtml(s)
  if (panel.kind === 'ask') return `<div class="pw-panel"><h3>${esc(teamName(s.i))}: ${reason(s)}. Out?</h3>
    <div class="pw-row"><button class="pw-pill" data-pw="ask-no">Still in</button><button class="pw-pill main" data-pw="ask-yes">Out</button></div></div>`
  if (panel.kind === 'out') return `<div class="pw-panel"><h3>How is ${esc(mates(s.i).map(m => m.name).join(' + '))} out?</h3>
    <div class="pw-row">${(reason(s) ? [reason(s)] : []).concat('gave up', 'empty library', 'card effect', 'other').map(how => `<button class="pw-pill" data-pw="how" data-how="${how}">${label(how)}</button>`).join('')}</div>
    <button class="pw-pill" data-pw="back">Still in</button></div>`
  const n = number(s.i, panel.kind, panel.j, panel.k)
  return `<div class="pw-panel"><h3>${esc(n.title)}</h3>
    <div class="pw-row"><button class="pw-step" data-pw="step" data-by="-1" aria-label="Less">−</button><b data-panel></b><button class="pw-step" data-pw="step" data-by="1" aria-label="More">+</button></div>
    <small data-note></small><button class="pw-pill main" data-pw="back">Done</button></div>`
}

/** Only changes texts, so a finger never loses its button. Called by show(). */
function refreshWindow() {
  showMarks()
  if (openFor === null) return
  const s = seats[openFor], root = document.querySelector('#pw')
  // A limit is reached: ask right here, not only on the tile underneath.
  if (!s.out && askedOut(s) && panel?.kind !== 'ask') { panel = { kind: 'ask' }; buildWindow(); return notYet(document.querySelector('#pw')) }
  if (panel) {
    if (panel.kind === 'ask' || panel.kind === 'out' || panel.kind === 'win') return
    const n = number(openFor, panel.kind, panel.j, panel.k)
    root.querySelector('[data-panel]').textContent = n.read()
    root.querySelector('[data-note]').textContent = n.note()
    return
  }
  root.querySelector('[data-life]').textContent = s.life
  for (const el of root.querySelectorAll('[data-kind]')) {
    const { kind, j, k } = el.dataset, value = number(openFor, kind, Number(j), Number(k)).read(), b = el.querySelector('b')
    b.textContent = value
    b.className = !value ? 'zero' : kind === 'damage' && value >= 12 ? 'is-yellow' : kind === 'poison' && value > 6 ? 'is-green' : ''
  }
  for (const el of root.querySelectorAll('.pw-place')) el.classList.toggle('out', !!seats[el.dataset.j].out)
  const mark = (key, on, icon, text, holder = '') => {
    const el = root.querySelector(`[data-pw="${key}"]`)
    el.classList.toggle('on', on); el.setAttribute('aria-pressed', on)
    el.querySelector('.value').innerHTML = ICONS[icon]; el.querySelector('small').textContent = text
    el.querySelector('i').textContent = holder
  }
  for (const key of ['monarch', 'initiative']) {
    const holder = extras[key]
    mark(key, holder === openFor, key, label(key), holder === null || holder === openFor ? '' : seats[holder].name)
  }
  mark('ascend', s.ascend, 'ascend', 'Ascend')
  mark('sky', !!extras.sky, extras.sky ?? 'day', extras.sky ? label(extras.sky) : 'Day/night')
}
/** What others must be able to see stays on the tile, but only once it is used. */
function showMarks() {
  for (const s of seats) {
    const el = document.querySelector(`.seat[data-i="${s.i}"]`)
    el.style.setProperty('--field', `${el.querySelector('.field').offsetWidth}px`)
    el.querySelector('.have').innerHTML = [extras.monarch === s.i && 'monarch', extras.initiative === s.i && 'initiative', s.ascend && 'ascend']
      .filter(Boolean).map(key => `<span>${ICONS[key]}</span>`).join('') + (s.tax.some(Boolean) ? `<span>${ICONS.tax}${s.tax.join('|')}</span>` : '')
    el.querySelector('.count').innerHTML = COUNTERS.filter(kind => s[kind]).map(kind => `<span>${ICONS[kind]}${s[kind]}</span>`).join('')
  }
}

// ---------- Taps and holds ----------
const PW = {
  close: closeWindow,
  back: () => { panel = null; buildWindow() },
  number: d => { const n = number(openFor, d.kind, Number(d.j), Number(d.k)); change(n, n.step) },
  step: (d, amount) => { if (!panel?.kind || panel.kind === 'ask') return; const n = number(openFor, panel.kind, panel.j, panel.k); change(n, d.by * n.step * amount) },
  monarch: () => setExtra('monarch', extras.monarch === openFor ? null : openFor, `${seats[openFor].name}: monarch ${extras.monarch === openFor ? 'removed' : ''}`.trim()),
  initiative: () => setExtra('initiative', extras.initiative === openFor ? null : openFor, `${seats[openFor].name}: initiative ${extras.initiative === openFor ? 'removed' : ''}`.trim()),
  ascend: () => { const s = seats[openFor]; s.ascend = !s.ascend; record(`${s.name}: ascend${s.ascend ? '' : ' removed'}`, () => { s.ascend = !s.ascend }); show() },
  sky: () => setExtra('sky', extras.sky === 'day' ? 'night' : 'day', extras.sky === 'day' ? 'It becomes night' : 'It becomes day'),
  out: () => { panel = { kind: 'out' }; buildWindow() },
  how: d => { const i = openFor; closeWindow(); knockOut(i, d.how) },
}
Object.assign(PW, {
  'ask-yes': () => { const i = openFor; closeWindow(); knockOut(i) },
  'ask-no': () => { stayIn(openFor); panel = null; buildWindow() },
})
const HOLD = {
  number: d => { panel = { kind: d.kind, j: Number(d.j), k: Number(d.k) }; buildWindow() },
  sky: () => { if (extras.sky) setExtra('sky', null, 'No day or night') },
}
function startWindow() {
  const shade = document.querySelector('#pw-shade')
  shade.addEventListener('pointerdown', event => {
    const button = event.target.closest('button')
    if (!button) { if (event.target === shade) startPress(event, shade, closeWindow); return }
    const { pw } = button.dataset
    if (pw === 'step') return startPress(event, button, () => PW.step(button.dataset, 1), () => PW.step(button.dataset, 5), true)
    startPress(event, button, () => PW[pw](button.dataset), HOLD[pw] && (() => HOLD[pw](button.dataset)))
  })
  shade.addEventListener('click', event => {                  // keyboard only; fingers are handled above
    event.stopPropagation()
    const button = event.target.closest('button')
    if (button && event.detail === 0) PW[button.dataset.pw](button.dataset, 1)
  })
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !shade.hidden) closeWindow() })
}
