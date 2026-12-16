// Mockup 4: the strip in the middle, with the button that ends the turn, and the menu. Uses the same window as player-window.js.
Object.assign(ICONS, {
  menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  plane: svg('<circle cx="12" cy="12" r="5"/><path d="M17 9.500c3 .300 4.800 1.200 4.800 2.500 0 2-4.400 3.500-9.800 3.500S2.200 14 2.200 12c0-1.300 1.800-2.200 4.800-2.500"/>'),
  dice: svg('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.500 8.500h.01M15.500 15.500h.01M15.500 8.500h.01M8.500 15.500h.01M12 12h.01"/>'),
  mana: svg('<path d="M12 3 4.500 8.500 7.300 17.500h9.400l2.800-9z"/><circle cx="12" cy="11.500" r="2.500"/>'),
  flip: svg('<path d="M4 9h13l-3-3M20 15H7l3 3"/>'),
})
const stripHtml = () => `<div id="strip" role="toolbar" aria-label="Game"><span class="backdrop" aria-hidden="true">${slimTable() ? slimDeviceHtml() + slimMarkHtml() : deviceHtml() + `<svg class="turnmark" viewBox="-100 -100 200 200"><path d="${arc(91, -28, 28)}"/><circle r="4.600" cy="-91"/></svg>`}</span>
  <button data-strip="menu" aria-label="Menu">${ICONS.menu}</button>
  <button data-strip="plane" aria-label="Planechase">${ICONS.plane}</button>
  <button data-strip="end" id="middle"><span class="label"></span></button>
  <button data-strip="dice" class="later" aria-label="Dice">${ICONS.dice}</button>
  <button data-strip="mana" class="later" aria-label="Mana">${ICONS.mana}</button></div>`
function showStrip() {
  const nobody = active === null
  document.querySelector('#strip').classList.toggle('nobody', nobody)
  document.querySelector('#middle').style.setProperty('--face', `${nobody ? 0 : { left: 90, right: -90, bottom: 0, top: 180 }[places[active].side]}deg`)
  document.querySelector('#middle').classList.toggle('sideways', !nobody && ['left', 'right'].includes(places[active].side))
  document.querySelector('#middle .label').innerHTML = `<span class="turn">${extras.sky ? ICONS[extras.sky] : ''}Turn ${turn}</span><b>${nobody ? 'Who starts?' : 'End turn'}</b>`
  document.querySelector('[data-strip=plane]').classList.toggle('on', !!setup.plane)
}
/** Turns the arc round the device towards the tile(s) whose turn it is, always the short way. */
function pointTurnMark(lit, from) {
  const mark = document.querySelector('#strip .turnmark'), box = el => el.getBoundingClientRect()
  if (!lit.length) return
  const x = lit.reduce((sum, el) => sum + box(el).x + box(el).width / 2, 0) / lit.length - from.x
  const y = lit.reduce((sum, el) => sum + box(el).y + box(el).height / 2, 0) / lit.length - from.y
  const slim = mark.classList.contains('slim'), w = +mark.dataset.w, h = +mark.dataset.h
  const to = (slim ? slimNearest(x, y, w, h) : Math.atan2(x, -y)) * 180 / Math.PI                 // the slim one's arc goes to the nearest bit of its outline
  const at = slim ? slimHit(to * Math.PI / 180, w, h).along * 360 : to, was = mark.turned ?? at   // and counts along it
  mark.turned = was + ((at - was + 540) % 360 - 180)
  if (!slim) return void (mark.style.rotate = `${mark.turned}deg`)
  mark.querySelector('.arc').style.strokeDashoffset = 25 - mark.turned; mark.querySelector('.dot').style.strokeDashoffset = -mark.turned
}
const STRIP = {
  menu: () => openMenu('menu'),
  end: () => active === null ? toast('Tap whoever starts, on their tile.') : nextTurn(),
  plane: () => { setup.plane = !setup.plane; showStrip(); toast(setup.plane ? 'Planechase is on. The cards come later.' : 'Planechase is off.') },
  dice: () => toast('Dice come later.'),
  mana: () => toast('Mana comes later.'),
}

// ---------- The menu window ----------
let menu = null                                      // { page, side }
/** Faces the player whose turn it is; the arrows turn it to the next side. */
function openMenu(page) { menu = { page, side: menu?.side ?? places[active ?? 0].side }; buildMenu() }
function buildMenu() {
  const shade = document.querySelector('#pw-shade'), last = history.at(-1)
  const ask = (question, text, action, yes) => `<div class="pw-panel"><h3>${question}</h3><p>${text}</p>
    <div class="pw-row"><button class="pw-pill" data-pw="${menu.page === 'end' ? 'close' : 'menu'}">Keep playing</button><button class="pw-pill main" data-pw="${action}">${yes}</button></div></div>`
  const pages = {
    menu: () => `<div class="pw-menu">
        <button class="pw-item" data-pw="undo" ${last ? '' : 'disabled'}>Undo<small>${last ? esc(last.text) : 'Nothing has happened yet'}</small></button>
        <button class="pw-item" data-pw="end">End game<small>Choose the winner, or a draw</small></button>
        <button class="pw-item" data-pw="reset">Start over<small>Same players and decks, nothing is saved</small></button>
        <button class="pw-item" data-pw="discard">Discard game<small>Back to the start screen without saving</small></button></div>
      <div class="pw-log">${logHtml()}</div>`,
    end: endMenuHtml,
    reset: () => ask('Start over?', 'Same players, seats and decks. Everything counted in this game is lost and nothing is saved.', 'reset-yes', 'Start over'),
    discard: () => ask('Discard this game?', 'Nothing is saved.', 'discard-yes', 'Discard'),
  }
  shade.hidden = false
  shade.innerHTML = `<div id="pw" role="dialog" aria-modal="true" aria-label="Menu" data-side="${menu.side}" tabindex="-1">
    <div class="pw-head"><h2>Turn ${turn}</h2><p>${active === null ? '' : esc(teamName(active))}</p>
      <button data-pw="flip" aria-label="Turn to another side">${ICONS.flip}</button><button data-pw="close" aria-label="Close">${X}</button></div>
    <div class="pw-body">${pages[menu.page]()}</div></div>`
  shade.firstElementChild.focus()
}
function logHtml() {
  if (!history.length) return '<h3>Latest changes</h3><p>Nothing yet</p>'
  let shown = null
  return history.slice().reverse().map(h => {
    const heading = h.turn === shown ? '' : `<h3>Turn ${h.turn}</h3>`
    shown = h.turn
    return `${heading}<p>${esc(h.text)}</p>`
  }).join('')
}
Object.assign(PW, {
  menu: () => openMenu('menu'),
  undo: () => { undo(); buildMenu() },
  flip: () => {
    const sides = [...new Set(places.map(p => p.side))]
    menu.side = sides[(sides.indexOf(menu.side) + 1) % sides.length]
    buildMenu()
  },
  reset: () => openMenu('reset'),
  discard: () => openMenu('discard'),
  'discard-yes': () => toStart(),
  'reset-yes': () => { closeWindow(); freshGame(); active = setup.first = null; show() },
})
