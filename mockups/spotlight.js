// Idea "Spotlight" for screen protection, as a second AMOLED mode. Loaded by spotlight.html after everything else in 2-game.html.
// Rules (Norman's idea, 2026-12-16):
//  - Whoever's turn it is keeps their tile and the big button. Every other tile is black.
//  - A press on the black area lights everything; the press itself does nothing else. After WAKE of no presses it goes dark again.
//  - When a turn ends, everything lights up for WAKE, then the next player is alone.
//  - Never dark while: nobody has started, a window or sheet is open, someone is asked "Out?".
//  - A press on the lit tile or the big button works at once and does not light the others (but keeps them lit if they are).
const SPOT = { mode: 'spot', wake: 10, orb: 'full', device: 'hidden' }      // mode: off | wander | spot
try { Object.assign(SPOT, JSON.parse(localStorage.getItem('mockup-spot'))) } catch { /* first visit */ }
for (const [key, value] of new URLSearchParams(location.search)) if (key in SPOT) SPOT[key] = typeof SPOT[key] === 'number' ? Number(value) : value
let touched = performance.now(), lastActive
const now = () => performance.now()
const on = () => SPOT.mode === 'spot'
const keepsAwake = () => active === null || !$('#pw-shade').hidden || !$('#end').hidden || !$('#shade').hidden || !!$('.seat.asking')
const asleep = () => on() && !keepsAwake() && now() - touched > SPOT.wake * 1000

// Spotlight and "wander" are two different modes: while spot is on, the wandering one is off (in memory only, the shared choice stays).
const applyLooksBefore = applyLooks
applyLooks = () => { if (on()) LOOKS.amoled = false; applyLooksBefore(); render() }

function render() {
  const root = document.documentElement
  root.toggleAttribute('data-spot', on())
  root.toggleAttribute('data-asleep', asleep())
  root.dataset.orb = SPOT.orb; root.dataset.device = SPOT.device
}
function save(change) {
  Object.assign(SPOT, change)
  localStorage.setItem('mockup-spot', JSON.stringify(SPOT))
  if (SPOT.mode !== 'spot') setLooks({ amoled: SPOT.mode === 'wander' }); else applyLooks()
  touched = now(); render()
}

// A turn ending (or being undone) lights everything for WAKE.
const afterShowBefore = afterShow
afterShow = () => { afterShowBefore(); if (active !== lastActive) { lastActive = active; touched = now() } render() }

// Presses. Captured before the table sees them, so a press that only wakes the screen never changes a life total.
document.addEventListener('pointerdown', event => {
  if (!on()) return
  if (!asleep()) { touched = now(); return }
  if (event.target.closest('.seat.turn, #middle, #mock')) return
  event.stopPropagation(); event.preventDefault()
  touched = now(); render()
}, true)

setInterval(() => {
  if (on() && (keepsAwake() || (!asleep() && presses.size))) touched = now()      // a finger held down keeps it lit
  render()
}, 200)

// ---------- Mockup only: the switches ----------
const mockSheetBefore = mockSheet
mockSheet = () => {
  mockSheetBefore()
  const row = (key, title, choices) => `<h3>${title}</h3><div class="list two">${choices.map(([value, label]) =>
    `<button class="item ${SPOT[key] === value ? 'on' : ''}" aria-pressed="${SPOT[key] === value}" data-set="${key}" data-value="${value}">${label}</button>`).join('')}</div>`
  $('#sheet').insertAdjacentHTML('beforeend', `<h3>Screen protection (replaces the OLED switch above)</h3>
    <div class="list two">${[['off', 'Off'], ['wander', 'Wander (agreed mode)'], ['spot', 'Spotlight (new idea)']].map(([value, label]) =>
      `<button class="item ${SPOT.mode === value ? 'on' : ''}" data-set="mode" data-value="${value}">${label}</button>`).join('')}</div>
    ${row('wake', 'Spotlight: lights stay on for', [[10, '10 seconds'], [3, '3 seconds, to see it']])}
    ${row('orb', 'Spotlight: the big button when dark', [['full', 'Full, as always'], ['ring', 'Ring and words'], ['words', 'Words only'], ['flat', 'Ring and words, also when awake']])}
    ${row('device', 'Spotlight: the device behind it when dark', [['hidden', 'Hidden'], ['shown', 'Shown']])}`)
}
document.addEventListener('click', event => {
  const button = event.target.closest("[data-set]")
  if (!button) return
  save({ [button.dataset.set]: button.dataset.set === 'wake' ? Number(button.dataset.value) : button.dataset.value })
  for (const b of button.parentElement.children) { b.classList.toggle('on', b === button); b.setAttribute('aria-pressed', b === button) }
})

applyLooks()
show()
