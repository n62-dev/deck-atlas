// The atlas as home screen: the device in the middle is the battlefield, three portals lead to the other areas.
// Back is the same device, waiting at the bottom edge: a tap goes home, press and slide goes straight to another area.
const $ = selector => document.querySelector(selector)
const ORDER = ['atlas', 'battlefield', 'chronicle', 'settings']
const PORTALS = { atlas: 0, settings: 120, chronicle: 240 }       // degrees, clockwise from the top
const still = matchMedia('(prefers-reduced-motion: reduce)')
let here = null, playing = false                                   // here: the open area, or null on the home screen
const table = $('#battlefield iframe')

$('#map').innerHTML = `${deviceHtml()}
  ${Array.from({ length: 6 }, () => '<i class="seat-light"></i>').join('')}
  <button class="core" id="core">${AREAS.battlefield.icon}<b>Battlefield</b><small>${AREAS.battlefield.hint}</small></button>
  ${Object.entries(PORTALS).map(([id, angle]) => `<span class="beam" style="--a:${angle}deg"></span><button class="portal" data-go="${id}" style="--a:${angle}deg">${portalHtml(AREAS[id].icon)}<b>${AREAS[id].label}</b><small>${AREAS[id].hint}</small></button>`).join('')}`
$('#way').innerHTML = deviceHtml()
$('#tabs').innerHTML = ORDER.map(id => `<button data-go="${id}">${AREAS[id].icon}${AREAS[id].label}</button>`).join('')
$('#fan').innerHTML = ORDER.map((id, i) => `<div data-to="${id}" style="--a:${[-66, -22, 22, 66][i]}deg;--i:${i}"><span>${AREAS[id].icon}</span><b>${AREAS[id].label}</b></div>`).join('')
$('#choose').innerHTML = chooseHtml()
for (const id in CONTENT) $(`#${id}`).innerHTML = `<div class="page">${CONTENT[id]()}</div>`
for (const id in MOUNT) MOUNT[id]($(`#${id}`))

// ---------- Moving ----------
/** An area just fades in or out, quickly. */
const fade = (area, opening) => area.animate([{ opacity: 0 }, { opacity: 1 }], { duration: still.matches ? 0 : 140, direction: opening ? 'normal' : 'reverse' }).finished
/** The rings spin up when something is chosen for a new game, and run out slowly. */
function spin(power = 1) {
  if (still.matches) return
  const run = { duration: 1300, easing: 'cubic-bezier(.12,.7,.2,1)' }
  $('#map .gear').animate([{ rotate: '0deg' }, { rotate: `${-120 * power}deg` }], run)
}

let moving = Promise.resolve()
function go(id, push = true) { moving = moving.then(() => travel(id, push)); return moving }
async function travel(id, push) {
  if (id === here) return
  const before = here, tabs = LOOKS.home === 'tabs'
  here = id
  if (push) history.pushState({ id }, '')
  document.querySelectorAll('.area').forEach(a => { a.style.zIndex = a.id === id ? 2 : 1 })
  if (id) $(`#${id}`).hidden = false
  chrome()
  if (!tabs) await fade($(`#${id ?? before}`), !!id)
  if (before) $(`#${before}`).hidden = true
}
/** What stands at the bottom edge: the device, the bar, or nothing while a game runs. */
function chrome() {
  const tabs = LOOKS.home === 'tabs', busy = playing && here === 'battlefield', choosing = !$('#choose').hidden
  $('#way').hidden = tabs || !here || busy
  $('#tabs').hidden = !tabs || busy || choosing
  document.body.classList.toggle('busy', busy)
  document.body.classList.toggle('away', !!here)
  for (const button of $('#tabs').children) button.toggleAttribute('aria-current', button.dataset.go === here)
}
document.addEventListener('click', event => {
  const button = event.target.closest('button')
  if (!button) return
  if (button.dataset.go) go(button.dataset.go)
  else if (button.dataset.mode) { chooseMode(button.dataset.mode); spin(.25) }
  else if (button.dataset.players) { choosePlayers(Number(button.dataset.players)); spin(.25) }
  else if (button.id === 'balance') { game.bonus = !game.bonus; showChoice() }
  else if (button.id === 'core') openChoice()
  else if (button.id === 'not-now') history.back()
  else if (button.id === 'to-table') toTable()
})
addEventListener('popstate', async ({ state }) => {
  if (!$('#choose').hidden && !state?.choose) closeChoice()
  if (state?.choose) return openChoice(false)
  go(state?.id ?? (LOOKS.home === 'tabs' ? 'battlefield' : null), false)
})

// ---------- Choosing the game, on top of the atlas ----------
async function openChoice(push = true) {
  if (!$('#choose').hidden) return
  if (here) await go(null, false)
  if (push) history.pushState({ choose: true }, '')
  $('#choose').hidden = false
  document.body.classList.add('choosing')
  showChoice(); chrome(); spin(.8)
}
function closeChoice() { $('#choose').hidden = true; document.body.classList.remove('choosing'); chrome() }
async function toTable() {
  table.contentWindow.postMessage({ game: { ...game } }, '*')
  await go('battlefield')
  closeChoice()
}

// ---------- The device at the bottom edge ----------
let press = null
const fan = open => { $('#fan').hidden = !open; document.querySelectorAll('#fan .lit').forEach(el => el.classList.remove('lit')) }
$('#way').addEventListener('pointerdown', event => {
  $('#way').setPointerCapture(event.pointerId)
  press = { x: event.clientX, y: event.clientY, open: false, to: null }
  press.wait = setTimeout(openFan, 260)
})
function openFan() { if (press && !press.open) { press.open = true; fan(true) } }
$('#way').addEventListener('pointermove', event => {
  if (!press) return
  if (press.y - event.clientY > 14 || Math.abs(press.x - event.clientX) > 20) openFan()
  if (!press.open) return
  // Only the direction counts, so the finger needn't land on a small circle. The device turns along with it.
  const dx = event.clientX - innerWidth / 2, dy = innerHeight - event.clientY, far = Math.hypot(dx, dy) > 74, angle = Math.atan2(dx, dy) * 180 / Math.PI
  press.to = far ? ORDER[Math.min(3, Math.max(0, Math.floor((angle + 88) / 44)))] : null
  $('#way').style.setProperty('--turn', `${angle}deg`)
  for (const el of $('#fan').children) el.classList.toggle('lit', el.dataset.to === press.to)
})
function letGo() { clearTimeout(press?.wait); press = null; fan(false); $('#way').style.removeProperty('--turn') }
$('#way').addEventListener('pointerup', () => { const { open, to } = press ?? {}; letGo(); if (!open) go(null); else if (to) go(to) })
$('#way').addEventListener('pointercancel', letGo)
$('#way').addEventListener('click', event => { if (event.detail === 0) go(null) })          // keyboard
addEventListener('contextmenu', event => event.preventDefault())

// ---------- The game table in its frame ----------
addEventListener('message', ({ data }) => {
  if (data?.playing !== undefined) { playing = data.playing; chrome() }
  if (data?.game) Object.assign(game, data.game)
  if (data?.chooseGame) openChoice()
})

// ---------- Mockup only ----------
$('#mock').addEventListener('click', () => {
  $('#sheet').innerHTML = `<h2>Mockup only</h2>${looksHtml(['home', 'amoled', 'fast', 'group'])}<form method="dialog"><button class="item">Close</button></form>`
  $('#sheet').showModal()
})
$('#sheet').addEventListener('click', event => { if (event.target.id === 'sheet') $('#sheet').close() })
let shownHome = LOOKS.home
addEventListener('looks', () => {
  if (shownHome !== LOOKS.home) { shownHome = LOOKS.home; if (!here && LOOKS.home === 'tabs') go('battlefield') }
  chrome()
  if (here !== 'settings' && !$('#sheet').open) $('#settings').innerHTML = `<div class="page">${CONTENT.settings()}</div>`
})

/** Asked once: a web app can't find out which screen a phone has. */
if (!LOOKS.asked) {
  $('#sheet').innerHTML = `<h2>Does this phone have an OLED screen?</h2><p>Most newer iPhones and Android phones do. A life counter stays on for hours, which can leave marks on such a screen. With protection on, the game table turns black and its numbers move slowly.</p>
    <form method="dialog" class="list"><button class="start" value="yes">Yes, or not sure</button><button class="item" value="no">No</button></form>`
  $('#sheet').addEventListener('close', () => setLooks({ asked: true, amoled: $('#sheet').returnValue !== 'no' }), { once: true })
  $('#sheet').showModal()
}
history.replaceState(null, '')
if (LOOKS.home === 'tabs') go('battlefield', false); else chrome()
