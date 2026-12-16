// Device family mockup: the atlas device as one object in all its sizes. Home (its core and portals), the way back, the window for a new game
// and the game table (family-table.js). The purple "mockup" tab switches between the options for each of Norman's points and goes to every
// screen. Approved by Norman 2026-12-16 with the options it starts on; see "Device family mockup" in docs/battlefield-design.md.
const $ = (selector, el = document) => el.querySelector(selector)
const $$ = (selector, el = document) => [...el.querySelectorAll(selector)]

const OPT = { types: '3', layout: 'low', portal: 'orb', backcore: 'icon', orbs: 'lines', link: 'spokes', players: '4', boxes: true, bar: 'halo', edge: 'above', glow: 'soft', pin: false, pick: 'types', frame: 'fair', still: false }
try { Object.assign(OPT, JSON.parse(localStorage.getItem('device-family'))) } catch { /* first visit */ }
for (const [key, value] of new URLSearchParams(location.search)) if (key in OPT) OPT[key] = typeof OPT[key] === 'boolean' ? value === '1' : value
/** Shown in the mockup tab, so Norman can see he has the newest page; raise it with ?v= in device-family.html on every change. */
const VERSION = 'Version 7, 16 December 2026: a fatter turn mark, snug on the button; corner seats on the corner'
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
const still = () => OPT.still || reduce.matches

const MORE = {
  menu: icon('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  plane: icon('<circle cx="12" cy="12" r="5"/><path d="M17 9.5c3 .3 4.8 1.2 4.8 2.5 0 2-4.4 3.5-9.8 3.5S2.2 14 2.2 12c0-1.3 1.8-2.2 4.8-2.5"/>'),
  dice: icon('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 8.5h.01M15.5 15.5h.01M15.5 8.5h.01M8.5 15.5h.01M12 12h.01"/>'),
  mana: icon('<path d="M12 3 4.5 8.5 7.3 17.5h9.4l2.8-9z"/><circle cx="12" cy="11.5" r="2.5"/>'),
  ffa: icon('<circle cx="12" cy="4.5" r="2.3"/><circle cx="19.5" cy="12" r="2.3"/><circle cx="12" cy="19.5" r="2.3"/><circle cx="4.5" cy="12" r="2.3"/>'),
  duel: icon('<circle cx="12" cy="4.5" r="2.3"/><circle cx="12" cy="19.5" r="2.3"/><path d="M6 12h12"/>'),
  teams: icon('<circle cx="7.5" cy="6" r="2.3"/><circle cx="16.5" cy="6" r="2.3"/><circle cx="7.5" cy="18" r="2.3"/><circle cx="16.5" cy="18" r="2.3"/><path d="M3 12h18"/>'),
  archenemy: icon('<circle cx="12" cy="5" r="2.6"/><circle cx="5" cy="19" r="2"/><circle cx="12" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><path d="M12 9v5"/>'),
  star: icon('<path d="m12 3 2.6 6 6.4.5-4.9 4.2 1.5 6.3L12 16.6 6.4 20l1.5-6.3L3 9.5 9.4 9z"/>'),
  emperor: icon('<path d="M4 17 3 7l5 4 4-6 4 6 5-4-1 10z"/><path d="M5 20h14"/>'),
  more: icon('<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'),
}

/** The orb: a dark disc, the device's rings and studs, a hub with an icon. `ring` is the radius of the arcs, out of 100; `ccw` turns them anticlockwise. */
const orbHtml = (inner = '', { ring = 71, groove = 80, stud = 7, ccw = false } = {}) => `<span class="orb${ccw ? ' ccw' : ''}"><i class="disc"></i><svg class="gear" viewBox="-100 -100 200 200" aria-hidden="true">
  <circle class="groove" r="${groove}"/>${around(3, a => `<path d="${arc(ring, a + 9, a + 111)}"/><circle class="stud" r="${stud}" cy="${-ring}" transform="rotate(${a})"/>`)}</svg><span class="hub">${inner}</span></span>`

// ---------- Building the screens ----------
// The three places round the device for the portals. Settings and Chronicle stand closest, so they turn opposite ways (see anticlockwiseRound()).
const SLOTS = [['up', '0deg'], ['', 'var(--a1)'], ['', 'calc(360deg - var(--a1))']]
const PORTALS = ['atlas', 'settings', 'chronicle']
// The types of game: name, numbers of players, the line under the chosen one. The last four are only examples, to see how many orbs fit
// ("More game types" in the mockup tab); none of them is planned like this.
const TYPES = { ffa: ['Free-for-all', [3, 4, 5, 6], '3 to 6 players'], duel: ['Duel', [2], '2 players'], teams: ['Two-Headed Giant', [4], '2 teams of 2'],
  archenemy: ['Archenemy', [3, 4, 5, 6], 'Example only', true], star: ['Star', [5], 'Example only', true], emperor: ['Emperor', [6], 'Example only', true],
  plane: ['Planechase only', [2, 3, 4, 5, 6], 'Example only', true] }
const ALL_TYPES = Object.keys(TYPES)
const typeIds = () => ALL_TYPES.slice(0, +OPT.types)
const AROUND = { 2: [0, 180], 3: [300, 60, 180], 4: [315, 45, 135, 225], 5: [315, 45, 110, 180, 250], 6: [320, 40, 90, 140, 220, 270] }

$('#map').innerHTML = deviceHtml()
  + Array.from({ length: 6 }, () => '<i class="seat-light"></i>').join('')
  + `<button class="core" id="core" aria-label="Battlefield">${AREAS.battlefield.icon}<b>Battlefield</b><small>Start a game</small></button>`
  + PORTALS.map((id, i) => `<span class="beam" style="--a:${SLOTS[i][1]}"></span><button class="portal ${SLOTS[i][0]}" data-go="${id}" style="--a:${SLOTS[i][1]}" aria-label="${AREAS[id].label}">
      <span class="flat">${AREAS[id].icon}</span>${orbHtml(AREAS[id].icon, { ccw: anticlockwiseRound([0, 140, 220])[i] })}<span class="tag"><b>${AREAS[id].label}</b><small>${AREAS[id].hint}</small></span></button>`).join('')
/**
 * Where the type orbs stand round the device, in degrees clockwise from the top, for any number of types: evenly on the arc from -a1 to
 * a1 (the lowest places of the portals), so that the bottom stays free for the window below. The first type stands at the top (with an
 * even number the first two stand either side of it), the rest follow right, left, right… going down.
 */
function typeAngles(n, a1) {
  if (n === 1) return [0]
  const slots = Array.from({ length: n }, (_, k) => -a1 + k * 2 * a1 / (n - 1))
  return slots.sort((a, b) => Math.abs(a) - Math.abs(b) || b - a)
}
/** Which orbs on a ring turn anticlockwise: going clockwise, each turns the other way from the one before. With an odd number one pair
 *  must turn the same way, so the count starts after the widest gap and that pair stands across it. */
function anticlockwiseRound(angles) {
  const round = angles.map(a => (a + 360) % 360), sorted = [...round].sort((a, b) => a - b), n = sorted.length
  const gap = j => (sorted[(j + 1) % n] - sorted[j] + 360) % 360 || 360
  let widest = 0
  sorted.forEach((a, j) => { if (gap(j) >= gap(widest)) widest = j })
  return round.map(a => (sorted.indexOf(a) - widest - 1 + n) % 2 === 1)
}
/** At most this many orbs stand round the device. With more types the last place is a "More" orb that turns the ring to the next page. */
const RING = 6
/** The types on the page of the ring that shows, and how many pages there are. */
function typePage() {
  const ids = typeIds()
  if (ids.length <= RING) return { ids, pages: 1 }
  const pages = Math.ceil(ids.length / (RING - 1))
  S.page %= pages
  return { ids: ids.slice(S.page * (RING - 1), (S.page + 1) * (RING - 1)), pages }
}
/** The type orbs of the page that shows, built again when it turns or the mockup tab changes the number of types or the portals' places. */
function buildTypes() {
  $$('#map .typeorb').forEach(el => el.remove())
  const { ids, pages } = typePage(), places = pages > 1 ? [...ids, 'more'] : ids
  const angles = typeAngles(places.length, OPT.layout === 'low' ? 140 : 120), ccw = anticlockwiseRound(angles)
  $('#map').insertAdjacentHTML('beforeend', places.map((id, i) => `<button class="typeorb ${Math.abs(angles[i]) < 90 ? 'up' : ''} ${TYPES[id]?.[3] || id === 'more' ? 'example' : ''}"
    ${id === 'more' ? 'data-more' : `data-type="${id}"`} style="--a:${angles[i]}deg" aria-label="${id === 'more' ? 'More types' : TYPES[id][0]}" tabindex="-1">${orbHtml(MORE[id], { ccw: ccw[i] })}
    <span class="tag"><b>${id === 'more' ? 'More' : TYPES[id][0]}</b><small>${id === 'more' ? `${S.page + 1} of ${pages}` : TYPES[id][2]}</small></span></button>`).join(''))
}
/** "More": the device turns and the next types come out of it. */
function turnPage() {
  S.page++
  buildTypes()
  showChoice()
  fitChoosing()
  spin(.6)
  if (!still()) $$('#map .typeorb').forEach((el, i) => el.animate([{ scale: .2, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 380, delay: i * 40, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'backwards' }))
}
/** The way back's own orb, for when no portal was taken (the window for a new game, the start screen). */
const ownOrb = new DOMParser().parseFromString(orbHtml(), 'text/html').body.firstChild

const S = { view: 'home', carried: null, game: { type: 'ffa', count: 4, bonus: false }, page: 0, busy: false }

// ---------- Moving between screens ----------
const VIEWS = { home: '#home', area: '#area', start: '#start', table: '#tableview' }
function show(view) {
  for (const [name, selector] of Object.entries(VIEWS)) $(selector).hidden = name !== view && !(view === 'choosing' && name === 'home')
  S.view = view
  document.documentElement.classList.toggle('away', view === 'area' || view === 'start')
  document.documentElement.classList.toggle('choosing', view === 'choosing')
  $('#window').hidden = view !== 'choosing'
  if (view !== 'choosing') { $('#core b').textContent = 'Battlefield'; $('#core small').textContent = 'Start a game' }
  $('#way').hidden = !['area', 'start', 'choosing'].includes(view)
  if (view === 'table') renderTable()
}
const fade = (el, appear, duration = 260) => still() ? Promise.resolve() : el.animate([{ opacity: 0 }, { opacity: 1 }], { duration, direction: appear ? 'normal' : 'reverse', easing: 'ease-out' }).finished

/** How many orbs are on their way to or from the way back; while one is, the way back shows no halo. */
let moving = 0

/** Moves an element into another parent and lets it travel there from where it was: the same object, not a copy. It stays in the way back,
 *  which lies over everything, while it travels: on the way out it moves there first, on the way home only when it has arrived. */
async function travel(el, parent, { lift = 0, duration = 620, home = false } = {}) {
  const first = el.getBoundingClientRect()
  if (!home) parent.prepend(el)
  const last = (home ? parent : el).getBoundingClientRect()
  if (still()) return void parent.prepend(el)
  const dx = last.x + last.width / 2 - (first.x + first.width / 2), dy = last.y + last.height / 2 - (first.y + first.height / 2), s = last.width / first.width
  // Where it is drawn, relative to where it lies in the page: on the way out from the portal to here, on the way home from here to the portal.
  const at = (t, lifted) => ({ transform: `translate(${dx * (home ? t : t - 1)}px, ${dy * (home ? t : t - 1) - lifted}px) scale(${home ? 1 + (s - 1) * t : (1 + (s - 1) * t) / s})` })
  const frames = [at(0, 0), { ...at(.5, lift), offset: .5 }, at(1, 0)]
  $('.gear', el)?.animate([{ rotate: '0deg' }, { rotate: `${dy > 0 ? -240 : 240}deg` }], { duration: duration + 500, easing: 'cubic-bezier(.12,.7,.2,1)' })
  if (home) el.classList.add('homing')
  $('#way').classList.toggle('moving', ++moving > 0)
  await el.animate(frames, { duration, easing: 'cubic-bezier(.35,.1,.25,1)', fill: 'forwards' }).finished
  $('#way').classList.toggle('moving', --moving > 0)
  if (home) parent.prepend(el)
  el.classList.remove('homing')
  el.getAnimations().forEach(a => a.cancel())
}

function putOwnOrb() {
  if (S.carried) return
  if (!$('#way').contains(ownOrb)) $('#way').prepend(ownOrb)
  $('#way').classList.remove('peek'); void $('#way').offsetWidth; $('#way').classList.add('peek')
}

async function openArea(id) {
  if (S.busy) return
  S.busy = true
  fillArea(id)
  const portal = $(`.portal[data-go=${id}]`)
  show('area')
  $('#home').hidden = false
  if (OPT.portal !== 'flat') {
    ownOrb.remove()
    S.carried = $('.orb', portal)
    $('#way').classList.remove('peek')
    travel(S.carried, $('#way'), { lift: 30 })
  } else putOwnOrb()
  fade($('#area'), true)
  await fade($('#home'), false)
  $('#home').hidden = true
  S.busy = false
}

async function goHome() {
  if (S.busy) return
  S.busy = true
  if (S.view === 'choosing') {
    document.documentElement.classList.remove('choosing')
    $('#window').hidden = true
    S.view = 'home'
    fitChoosing()
    await fade($('#way'), false, 200)
    show('home')
    S.busy = false
    return
  }
  const leaving = $(VIEWS[S.view])
  show('home')
  leaving.hidden = false
  const orb = S.carried
  S.carried = null
  if (orb) {
    $('#way').hidden = false
    travel(orb, $(`.portal[data-go=${$('#area').dataset.area}]`), { lift: -30, home: true }).then(() => ($('#way').hidden = !['area', 'start', 'choosing'].includes(S.view)))
  }
  fade($('#home'), true)
  await fade(leaving, false)
  leaving.hidden = true
  S.busy = false
}

/** Straight to a screen, without animation: for the mockup tab. */
function jump(view) {
  if (S.carried) { $(`.portal[data-go=${$('#area').dataset.area}] .flat`).after(S.carried); S.carried = null }
  ownOrb.remove()
  $$('.typeorb .orb').forEach(orb => orb.getAnimations().forEach(a => a.cancel()))
  $('#start').style.clipPath = ''
  if (view === 'area') { fillArea('atlas'); if (OPT.portal !== 'flat') { S.carried = $('.portal[data-go=atlas] .orb'); $('#way').prepend(S.carried) } else putOwnOrb() }
  if (view === 'start') { fillStart(); putOwnOrb() }
  if (view === 'choosing') return openChoosing()
  show(view)
  fitChoosing()
}

// ---------- Areas: long lists, to see what lies under the way back ----------
const DECKS = ['Krenko, Mob Boss', 'Atraxa, Praetors\' Voice', 'Edgar Markov', 'Thrasios + Tymna', 'Meren of Clan Nel Toth', 'Lathril, Blade of the Elves', 'Kinnan, Bonder Prodigy',
  'Isshin, Two Heavens as One', 'Muldrotha, the Gravetide', 'Wilhelt, the Rotcleaver', 'Yuriko, the Tiger\'s Shadow', 'Prosper, Tome-Bound', 'Chulane, Teller of Tales',
  'Feather, the Redeemed', 'Gishath, Sun\'s Avatar', 'Teysa Karlov', 'Zur the Enchanter', 'Sythis, Harvest\'s Hand']
const WHO = ['Wren', 'Tobin', 'Isolde', 'Caspian', 'Odette', 'Fenn']
const PAGES = {
  atlas: ['Atlas', '18 decks of the Friday table', DECKS.map((deck, i) => [deck, WHO[i % 6], `${2 + (i * 5) % 9} games`])],
  chronicle: ['Chronicle', '16 games', DECKS.slice(0, 16).map((deck, i) => [`${WHO[(i * 5) % 6]} won with ${deck.split(',')[0]}`, `${4 - (i % 2)} players · ${['Friday', 'Saturday', '12 December', '5 December'][i % 4]}`, `Turn ${7 + (i * 3) % 6}`])],
  settings: ['Settings', 'This phone and the group', [['Home screen', 'Atlas'], ['OLED screen', 'Yes, protect it'], ['Commander art', 'Off'], ['Timer', 'On'], ['Warnings', 'On'], ['Turn order balance', 'Off'],
    ['Type of game', 'Free-for-all'], ['Starting life', '40'], ['Group key', 'Friday table'], ['Show the key', 'QR code'], ['Scan QR code', 'Join a group'], ['Same Wi-Fi', '2 phones nearby'],
    ['Send a file', 'Backup of the group'], ['Open a file', 'From another phone'], ['Reduce motion', 'Off'], ['About', 'Version 0.5']].map(([label, value]) => [label, value, ''])],
}
function fillArea(id) {
  const [title, sub, rows] = PAGES[id]
  $('#area').dataset.area = id
  $('#area').innerHTML = `<div class="page"><h1>${title}</h1><p>${sub}</p><ul>${rows.map(([main, small, end]) =>
    `<li><button data-tap="${main}"><b>${main}</b><small>${small}</small><span>${end}</span></button></li>`).join('')}</ul></div>`
  $('#area').scrollTop = 0
}

// ---------- The window for a new game (point 10) ----------
function windowHtml() {
  return `<h2 class="window-only">New game</h2>
    <div class="modes">${typeIds().map(id => `<button data-type="${id}">${TYPES[id][0]}</button>`).join('')}</div>
    <h3>Players</h3><div class="counts">${[2, 3, 4, 5, 6].map(n => `<button data-count="${n}">${n}</button>`).join('')}</div>
    <button class="check" id="balance"><i></i><span>Turn order balance<small>House rule for Free-for-all: the 3rd player scries 1, the last one gets one mana</small></span></button>
    <button class="go" id="to-table">To the table</button>`
}
function showChoice() {
  const { type, count, bonus } = S.game
  $$('[data-type]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.type === type); b.classList.toggle('chosen', b.dataset.type === type) })
  $$('[data-count]').forEach(b => { b.setAttribute('aria-pressed', +b.dataset.count === count); b.disabled = OPT.pick === 'window' && !TYPES[type][1].includes(+b.dataset.count) })
  $('#balance').setAttribute('aria-pressed', bonus); $('#balance').disabled = type !== 'ffa'
  $('#core b').textContent = 'New game'
  $('#core small').textContent = type === 'ffa' ? `${count} players` : TYPES[type][0]
  $$('.typeorb.chosen small').forEach(small => (small.textContent = type === 'ffa' ? `${count} players` : TYPES[type][2]))
  const angles = AROUND[count]
  $$('#map .seat-light').forEach((light, i) => {
    light.classList.toggle('on', i < count)
    if (i < count) light.style.setProperty('--a', `${angles[i]}deg`)
    light.classList.toggle('other', type === 'teams' && (i === 0 || i === 3))
  })
}
function choose(change) {
  const before = `${S.game.type}${S.game.count}`
  Object.assign(S.game, change)
  if (change.type && !TYPES[change.type][1].includes(S.game.count)) S.game.count = TYPES[change.type][1].includes(4) ? 4 : TYPES[change.type][1][0]
  if (change.count && !TYPES[S.game.type][1].includes(change.count)) S.game.type = change.count === 2 ? 'duel' : 'ffa'
  showChoice()
  fitChoosing()
  if (before !== `${S.game.type}${S.game.count}`) spin(.25)
}
function spin(power) {
  if (!still()) $('#map > .device .gear').animate([{ rotate: '0deg' }, { rotate: `${-120 * power}deg` }], { duration: 1300, easing: 'cubic-bezier(.12,.7,.2,1)' })
}
function openChoosing() {
  S.page = 0
  buildTypes()
  $('#window').innerHTML = windowHtml()
  show('choosing')
  putOwnOrb()
  showChoice()
  fitChoosing()
  spin(.8)
}
/** While choosing, the device and its orbs move up and shrink as far as needed to stay clear of the window below. */
function fitChoosing() {
  const map = $('#map')
  if (S.view !== 'choosing') { map.style.translate = map.style.scale = ''; return }
  const home = getComputedStyle($('#home')), sat = parseFloat(home.paddingTop) - 22
  const d = map.offsetWidth, o = parseFloat(home.getPropertyValue('--o'))
  const r = OPT.layout === 'now' ? d * .68 : d / 2 + o / 2 + 22
  // How far the type orbs reach above, below and to the side of the device's middle, with their names, the chosen one grown.
  let above = d / 2 + 20, below = d / 2 + 20, side = 0
  if (OPT.pick === 'types') for (const el of $$('#map .typeorb')) {
    const a = parseFloat(el.style.getPropertyValue('--a')) * Math.PI / 180, grow = el.classList.contains('chosen') ? 1.32 : 1
    const x = r * Math.sin(a), y = -r * Math.cos(a), half = o * grow / 2, tag = $('.tag', el), name = tag.offsetHeight + 6 * grow
    const up = el.classList.contains('up')
    above = Math.max(above, -y + half + (up ? name : 0))
    below = Math.max(below, y + half + (up ? 0 : name))
    side = Math.max(side, Math.abs(x) + Math.max(half, tag.offsetWidth / 2))
  }
  const top = sat + 12, bottom = $('#window').offsetTop - 10
  const s = Math.min(1, (bottom - top) / (above + below), side ? ($('#stage').clientWidth / 2 - 8) / side : 1)
  map.style.translate = `0 ${top + (bottom - top - (above + below) * s) / 2 + above * s - (map.offsetTop + d / 2)}px`
  map.style.scale = s
}

/** To the table: the chosen orb goes into the device's core, and the start screen opens out of it. */
async function commit() {
  if (S.busy) return
  S.busy = true
  const core = $('#core').getBoundingClientRect()
  const orb = OPT.pick === 'types' && $('.typeorb.chosen .orb')
  if (orb && !still()) {
    const box = orb.getBoundingClientRect(), grown = box.width / orb.offsetWidth
    const dx = (core.x + core.width / 2 - box.x - box.width / 2) / grown, dy = (core.y + core.height / 2 - box.y - box.height / 2) / grown
    $('.gear', orb).animate([{ rotate: '0deg' }, { rotate: '-300deg' }], { duration: 900, easing: 'ease-in' })
    await orb.animate([{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(${core.width / box.width})` }],
      { duration: 480, easing: 'cubic-bezier(.5,0,.25,1)', fill: 'forwards' }).finished
    spin(1.6)
  }
  fillStart()
  const stage = $('#stage').getBoundingClientRect(), x = core.x + core.width / 2 - stage.x, y = core.y + core.height / 2 - stage.y
  const start = $('#start')
  start.hidden = false
  start.style.zIndex = 35
  if (!still()) await start.animate([{ clipPath: `circle(${core.width / 2}px at ${x}px ${y}px)` }, { clipPath: `circle(${Math.hypot(stage.width, stage.height)}px at ${x}px ${y}px)` }],
    { duration: 560, easing: 'cubic-bezier(.6,0,.3,1)' }).finished
  start.style.zIndex = ''
  orb && orb.getAnimations().forEach(a => a.cancel())
  show('start')
  fitChoosing()
  putOwnOrb()
  S.busy = false
}

// ---------- Start screen, cut down ----------
function fillStart() {
  const { type, count } = S.game
  $('#start').innerHTML = `<div class="row"><button class="box grow" data-tap="The window for a new game"><span>${TYPES[type][0]}, ${count} players</span></button>
    <button class="box" data-tap="Starting life">${type === 'teams' ? 60 : 40}</button></div>
    <div class="seats">${WHO.slice(0, count).map(name => `<div>${name}</div>`).join('')}</div>
    <div class="bottom"><button class="again" data-tap="Last table">Last table</button><span class="hole"></span><button class="go" id="start-game">Start game</button></div>`
}

// ---------- Toast ----------
let toastTimer
function toast(text) {
  $('#toast').textContent = text
  $('#toast').classList.add('on')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => $('#toast').classList.remove('on'), 1600)
}

// ---------- Taps ----------
$('#core').addEventListener('pointerdown', () => $('#core').classList.add('lit'))
for (const type of ['pointerup', 'pointercancel', 'pointerleave']) $('#core').addEventListener(type, () => $('#core').classList.remove('lit'))
document.addEventListener('click', event => {
  const el = event.target.closest('button')
  if (!el || el.closest('#sheet')) return
  if (el.id === 'core') return openChoosing()
  if (el.classList.contains('portal')) return openArea(el.dataset.go)
  if (el.id === 'way') return goHome()
  if (el.dataset.more !== undefined) return turnPage()
  if (el.classList.contains('typeorb')) return el.classList.contains('chosen') ? commit() : choose({ type: el.dataset.type })
  if (el.dataset.type) return choose({ type: el.dataset.type })
  if (el.dataset.count) return choose({ count: +el.dataset.count })
  if (el.id === 'balance') return choose({ bonus: !S.game.bonus })
  if (el.id === 'to-table') return commit()
  if (el.id === 'start-game') { OPT.players = S.game.type === 'teams' ? 'hg' : String(S.game.count); return show('table') }
  if (el.id === 'last') return toast('Opens Chronicle')
  if (el.dataset.tap) return toast(`Tapped: ${el.dataset.tap}`)
  tableTap(el)
})

// ---------- The mockup tab ----------
const GROUPS = [
  ['Go to', 'Straight to a screen. Everything else is reached by tapping, as in the app.', [['go', [['home', 'Home'], ['area', 'Atlas'], ['choosing', 'New game'], ['start', 'Start screen'], ['table', 'Game table']]]]],
  ['1 · Portals and the device', 'Home on the narrow phone: the three portals must stand clear of the big device. "Lower" keeps the device as big as now and moves Settings and Chronicle down to 140°; "smaller device" keeps 120° and shrinks the device on narrow phones.',
    [['layout', [['now', 'As built'], ['low', 'Lower portals'], ['small', 'Smaller device']]]]],
  ['2 · The portal becomes the way back', 'Tap a portal: the orb itself travels to the bottom and is the way back; tap it there and it flies back to its place. "Way-back orb": the portals look like the way back already. "Merger": the portal\'s grey disc and icon inside the way back\'s rings; the disc shrinks and turns blue on the way.',
    [['portal', [['flat', 'As built, no travel'], ['orb', 'Way-back orb'], ['merge', 'Merger']]], ['backcore', [['icon', 'Way back keeps the area\'s icon'], ['plain', 'Plain blue, as built']]]]],
  ['3 · Orbs round the table\'s device', 'Menu, Planechase, dice and mana as small orbs; the device\'s turning ring is gone from the table. "Cross" is top, left, right, bottom everywhere; "along the lines" puts them on the lines between the tiles, which differ with the number of players. Joined to the End turn orb by short bars, with a dark grey ring round it (or a ring with a groove), or on a still ring through their middles. Red: an orb or line covers a name, life, − or +, or the small field.',
    [['orbs', [['strip', 'As built'], ['cross', 'Cross'], ['lines', 'Along the lines']]], ['link', [['spokes', 'Joined to End turn, grey ring'], ['groove', 'Joined, ring with a groove'], ['beads', 'On a still ring']]], ['players', [['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6'], ['hg', 'Two-Headed Giant']]], ['boxes', [[true, 'Show what to keep clear'], [false, 'Hide']]]]],
  ['4 · The way back without the black bar', 'Open Atlas and scroll: the list goes under the orb. Every row can still be scrolled above it. The start screen puts the orb between its two buttons. On the iPhone the orb sits above the home indicator, so a swipe up from it isn\'t taken for "go home".',
    [['bar', [['black', 'Black bar, as built'], ['clear', 'Clear'], ['halo', 'Clear, soft halo'], ['fade', 'Clear, bottom fades']]], ['edge', [['above', 'iPhone: above the home indicator'], ['now', 'iPhone: on the edge, as built']]]]],
  ['5 · Glow on the Battlefield orb', 'Press and hold the Battlefield orb on home (a mouse only has to be over it): light blue in the middle, grey towards the rim, nothing outside it.',
    [['glow', [['now', 'As built, none'], ['soft', 'Soft'], ['strong', 'Strong']]], ['pin', [[false, 'Only while pressed'], [true, 'Keep it lit']]]]],
  ['More game types', 'How the type orbs stand when there are more types. The four after Two-Headed Giant are only examples. They spread evenly from the top down to the portals\' lowest places, the bottom stays free; device and orbs shrink as far as needed. At most 6 orbs: with 7 or more types the last place is "More", which turns the ring to the next types.',
    [['types', [['3', '3, as now'], ['4', '4'], ['5', '5'], ['6', '6'], ['7', '7: More orb']]]]],
  ['10 · Choosing the battle', 'Tap the Battlefield orb. "Each type an orb": Free-for-all, Duel and Two-Headed Giant come out where the portals were; the chosen one grows. "To the table", or tapping the chosen orb again, sends it into the device and the start screen opens out of it. Back is the way-back orb in both.',
    [['pick', [['window', 'Window, Back is an orb'], ['types', 'Each type an orb']]]]],
  ['Phone', 'Reduce motion also follows the phone\'s own setting. The frame is for a computer only.', [['still', [[false, 'Motion'], [true, 'Reduce motion']]], ['frame', [['fair', 'Fairphone 412×915'], ['iphone', 'iPhone 13 390×844'], ['small', 'Small 360×640']]]]],
]
function sheetHtml() {
  return `<button class="close" aria-label="Close" value="close" formmethod="dialog">×</button><h2>Device family mockup</h2><p class="version">${VERSION}</p>
    ${GROUPS.map(([title, text, rows]) => `<h3>${title}</h3><p>${text}</p>${rows.map(([key, choices]) => `<div class="opts ${key === 'go' ? 'go-to' : ''}">${choices.map(([value, label]) =>
      `<button data-opt="${key}" data-value='${JSON.stringify(value)}' aria-pressed="${OPT[key] === value}">${label}</button>`).join('')}</div>`).join('')}`).join('')}`
}
$('#mock').addEventListener('click', () => { $('#sheet').innerHTML = sheetHtml(); $('#sheet').showModal() })
$('#sheet').addEventListener('click', event => {
  if (event.target === $('#sheet') || event.target.closest('.close')) return $('#sheet').close()
  const button = event.target.closest('[data-opt]')
  if (!button) return
  const key = button.dataset.opt, value = JSON.parse(button.dataset.value)
  if (key === 'go') { $('#sheet').close(); return jump(value) }
  const resets = (key === 'portal' || key === 'pick') && S.view !== 'home'
  OPT[key] = value
  localStorage.setItem('device-family', JSON.stringify(OPT))
  for (const b of button.parentElement.children) b.setAttribute('aria-pressed', b === button)
  apply()
  if (resets) jump(S.view === 'choosing' ? 'choosing' : 'home')
  if (key === 'players' && S.view !== 'table') { $('#sheet').close(); jump('table') }
})

function apply() {
  const root = document.documentElement
  if (!typeIds().includes(S.game.type)) Object.assign(S.game, { type: 'ffa', count: 4 })
  buildTypes()
  root.className = root.className.split(' ').filter(c => !/^(layout|portal|back|orbs|link|bar|edge|glow|pick|phone)-/.test(c)).join(' ')
  root.classList.add(`layout-${OPT.layout}`, `portal-${OPT.portal}`, `back-${OPT.backcore}`, `orbs-${OPT.orbs}`, `link-${OPT.link}`, `bar-${OPT.bar}`, `edge-${OPT.edge}`, `glow-${OPT.glow}`, `pick-${OPT.pick}`, `phone-${OPT.frame}`)
  root.classList.toggle('boxes', OPT.boxes)
  root.classList.toggle('still', OPT.still)
  root.classList.toggle('framed', innerWidth > 560 && innerHeight > 600)
  const [w, h] = { fair: [412, 915], iphone: [390, 844], small: [360, 640] }[OPT.frame]
  root.style.setProperty('--fw', `${w}px`)
  root.style.setProperty('--fh', `${h}px`)
  $('#core').classList.toggle('pin', OPT.pin)
  if (S.view === 'choosing') { $('#window').innerHTML = windowHtml(); showChoice() }
  requestAnimationFrame(() => { fitChoosing(); if (S.view === 'table') renderTable() })
}
addEventListener('resize', apply)
apply()
show('home')
