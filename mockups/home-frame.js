// One phone screen of the home-look mockup, set by its address (home-look.js makes them). Copied from src/ui/ (Home.svelte, TypeOrbs.svelte,
// flight.ts, fit-map.ts, orbs.ts, arc.ts) and src/features/battlefield/table-layout.ts, 2026-12-17; only what home shows is here.
//   view=home|choosing|area  layout=L0|L1|L2  socket=S1..S3  bg=B1..B4|B5a..B5c|B6a..B6d  still=1  black=1  speed=N  font=F1..F6  ring=R1..R4|R41 (R4 + few thick R1 ticks)
//   lights=4|2hg|6|2  ease=E1..E3  moment=away|between|flying  demo=choose|fly|wayin  closeup=1
const q = new URLSearchParams(location.search)
const opt = (key, fallback = '') => q.get(key) ?? fallback
const root = document.documentElement

const ICONS = {
  atlas: '<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>',
  battlefield: '<path d="m13 19 6-6"/><path d="M14.5 17.5 3.586 6.586A2 2 0 0 1 3 5.172V3h2.172a2 2 0 0 1 1.414.586L17.5 14.5"/><path d="m14.828 6.172 2.586-2.586A2 2 0 0 1 18.828 3H21v2.172a2 2 0 0 1-.586 1.414l-2.586 2.586"/><path d="m16 16 4 4"/><path d="m19 21 2-2"/><path d="m5 14 4 4"/><path d="m5 21-2-2"/><path d="M7.5 16.5 4 20"/>',
  chronicle: '<path d="M15 12h-5"/><path d="M15 8h-5"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/><path d="M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3"/>',
  settings: '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>',
}
const svg = inner => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`
const LABEL = { atlas: 'Atlas', chronicle: 'Chronicle', settings: 'Settings' }

// Where the portals stand: 0 at the top, ±1 at ±--a1 (120°, sideways 100°).
const LAYOUTS = { L0: { atlas: 0, settings: 1, chronicle: -1 }, L1: { settings: 0, atlas: -1, chronicle: 1 }, L2: { settings: 0, chronicle: -1, atlas: 1 } }
const TYPES = [
  { id: 'free-for-all', label: 'Free-for-all', icon: '<circle cx="12" cy="4.5" r="2.3"/><circle cx="19.5" cy="12" r="2.3"/><circle cx="12" cy="19.5" r="2.3"/><circle cx="4.5" cy="12" r="2.3"/>' },
  { id: 'duel', label: 'Duel', icon: '<circle cx="12" cy="4.5" r="2.3"/><circle cx="12" cy="19.5" r="2.3"/><path d="M6 12h12"/>' },
  { id: 'two-headed-giant', label: 'Two-Headed Giant', icon: '<circle cx="7.5" cy="6" r="2.3"/><circle cx="16.5" cy="6" r="2.3"/><circle cx="7.5" cy="18" r="2.3"/><circle cx="16.5" cy="18" r="2.3"/><path d="M3 12h18"/>' },
]
const AROUND = { 2: [0, 180], 4: [315, 45, 135, 225], 6: [320, 40, 90, 140, 220, 270] }
// The game the window is set to: its seat lights (Two-Headed Giant's left column is "other"), the chosen type and the lines under the orbs.
const GAMES = {
  4: { count: 4, type: 'free-for-all', teams: false },
  6: { count: 6, type: 'free-for-all', teams: false },
  2: { count: 2, type: 'duel', teams: false },
  '2hg': { count: 4, type: 'two-headed-giant', teams: true },
}
const game = GAMES[opt('lights', '4')]
const lineFor = type => (type === 'two-headed-giant' ? '2 teams of 2' : type === 'duel' ? '2 players' : `${game.type === 'free-for-all' ? game.count : 4} players`)

// E: the curves. E1 is today (the spring for everything on the ring, flight.ts's own curve for a flying orb).
const SETTLE = 'linear(0 0%, 0.0098 5%, 0.0388 10%, 0.086 15%, 0.1494 20%, 0.2267 25%, 0.3148 30%, 0.4105 35%, 0.51 40%, 0.6095 45%, 0.7052 50%, 0.7933 55%, 0.8706 60%, 0.934 65%, 0.9812 70%, 1.0102 75%, 1.02 80%, 1.0171 85%, 1.01 90%, 1.0029 95%, 1 100%)'
const EASES = {
  E1: { ring: 'cubic-bezier(0.3, 1.5, 0.5, 1)', flight: 'cubic-bezier(.35,.1,.25,1)' },
  E2: { ring: 'cubic-bezier(0.37, 0, 0.63, 1)', flight: 'cubic-bezier(0.37, 0, 0.63, 1)' },
  E3: { ring: SETTLE, flight: SETTLE },
}
const ease = EASES[opt('ease', 'E1')]
root.style.setProperty('--spring', ease.ring)

// orbs.ts and arc.ts
const LOWEST = 120
function typeAngles(n) {
  if (n === 1) return [0]
  return Array.from({ length: n }, (_, k) => -LOWEST + (k * 2 * LOWEST) / (n - 1)).sort((a, b) => Math.abs(a) - Math.abs(b) || b - a)
}
function anticlockwiseRound(angles) {
  const round = angles.map(a => (a + 360) % 360)
  const sorted = [...round].sort((a, b) => a - b)
  const n = sorted.length
  const gap = j => (sorted[(j + 1) % n] - sorted[j] + 360) % 360 || 360
  let widest = 0
  sorted.forEach((_, j) => gap(j) >= gap(widest) && (widest = j))
  return round.map(a => (sorted.indexOf(a) - widest - 1 + n) % 2 === 1)
}
function arc(r, from, to) {
  const at = d => [r * Math.sin((d * Math.PI) / 180), -r * Math.cos((d * Math.PI) / 180)].map(v => v.toFixed(2)).join(' ')
  return `M${at(from)}A${r} ${r} 0 0 1 ${at(to)}`
}
const STARTS = [0, 120, 240]
const orb = (icon, anticlockwise) =>
  `<span class="orb"><i class="disc"></i><svg class="gear${anticlockwise ? ' acw' : ''}" viewBox="-100 -100 200 200"><circle class="groove" r="80"/>${STARTS.map(s => `<path d="${arc(71, s + 9, s + 111)}"/><circle class="stud" r="7" cy="-71" transform="rotate(${s})"/>`).join('')}</svg><span class="hub">${icon}</span></span>`

// R: the device's outer ring gets one more detail.
const ticks = (n, r1, r2) => Array.from({ length: n }, (_, k) => { const a = (k * 2 * Math.PI) / n, [s, c] = [Math.sin(a), -Math.cos(a)]; return `M${(r1 * s).toFixed(2)} ${(r1 * c).toFixed(2)}L${(r2 * s).toFixed(2)} ${(r2 * c).toFixed(2)}` }).join('')
const DETAILS = {
  R1: `<path class="detail" d="${ticks(60, 89, 96)}"/>`,
  R2: '<circle class="detail" r="91"/>',
  R3: `<path class="detail fine" d="${ticks(60, 74.8, 78.3)}"/>`,
  R4: '<circle class="detail" r="84.5"/>',
  // Norman's pick (et-25): R4 and R1's ticks, but few and thicker (my reading: 12, 2.2 wide).
  R41: `<circle class="detail" r="84.5"/><path class="detail thick" d="${ticks(12, 89, 96)}"/>`,
}
const device = `<span class="device"><i></i><svg class="gear" viewBox="-100 -100 200 200"><circle class="groove" r="80"/>${STARTS.map(s => `<path d="${arc(71, s + 9, s + 111)}"/><circle class="stud" r="3.4" cy="-71" transform="rotate(${s})"/>`).join('')}${DETAILS[opt('ring')] ?? ''}</svg></span>`

// B: the background's lines.
function background(bg) {
  if (bg === 'B2') return { screen: ['top', 'right', 'bottom', 'left'].map(side => `<span class="edge ${side}"><i></i></span>`).join('') }
  if (bg === 'B4') return { screen: '<span class="grid"><i></i></span>' }
  if (bg === 'B1') return { around: Array.from({ length: 5 }, (_, k) => `<i style="--k:${k}"></i>`).join('') }
  if (bg.startsWith('B5')) return { flows: '<svg class="flows"></svg>' }
  if (bg.startsWith('B6')) return { flows: '<div class="pipes"></div>' }
  if (bg === 'B3') return { around: [[1.05, '5 9', 300], [1.5, '2 7', 420], [2.05, '9 14', 560]].map(([size, dash, t]) => `<svg style="--t:${t}s;left:calc(var(--d) * ${-size});top:calc(var(--d) * ${-size});width:calc(var(--d) * ${2 * size});height:calc(var(--d) * ${2 * size})" viewBox="-100 -100 200 200"><circle r="99" stroke-dasharray="${dash}" vector-effect="non-scaling-stroke"/></svg>`).join('') }
  return {}
}

// The page.
const bg = background(opt('bg'))
const sides = LAYOUTS[opt('layout', 'L1')]
const portals = Object.entries(sides).sort((a, b) => a[1] - b[1])
const portalTurns = anticlockwiseRound(portals.map(([, side]) => side * LOWEST))
const socket = opt('socket')
document.body.className = [socket && `s ${socket.toLowerCase()}`, opt('bg') && `bgx ${opt('bg').toLowerCase()}`, opt('black') && 'black', opt('font').toLowerCase(), opt('lights') && !opt('grey') ? 'lights-blue' : '', opt('closeup') && 'closeup'].filter(Boolean).join(' ')
if (opt('speed')) document.body.style.setProperty('--bg-speed', opt('speed'))
if (opt('still')) root.setAttribute('data-reduce-motion', '')

document.body.innerHTML = `
<div class="home">
  ${bg.screen ? `<div class="bg-layer">${bg.screen}</div>` : ''}
  <header><h1>Deck Atlas</h1><p>Thursday Commander</p></header>
  <div class="middle"><div class="map">
    ${bg.around ? `<div class="bg-around">${bg.around}</div>` : ''}
    ${device}
    ${bg.flows ?? ''}
    ${portals.map(([, side]) => `<span class="beam" style="--a:calc(var(--a1) * ${side})"></span>`).join('')}
    ${Array.from({ length: 6 }, () => '<i class="seat-light"></i>').join('')}
    <button class="core">${svg(ICONS.battlefield)}<b>Battlefield</b></button>
    ${portals.map(([area, side], i) => `<button class="ring-orb portal${side === 0 ? ' up' : ''}" data-area="${area}" style="--a:calc(var(--a1) * ${side})">${orb(svg(ICONS[area]), portalTurns[i])}<span class="tag"><b>${LABEL[area]}</b></span></button>`).join('')}
  </div></div>
  <button class="last"><small>Last game, Friday</small>Wren won with Krenko</button>
</div>
<i class="way-socket"></i>`
const home = document.querySelector('.home')
const map = document.querySelector('.map')
const still = () => root.hasAttribute('data-reduce-motion')
const sleep = ms => new Promise(done => setTimeout(done, ms))
let slow = 1

/** Slows every animation that has just started (transitions too), for the mockup's slow motion; the turning rings stay as they are. */
function slowDown() {
  if (slow === 1) return
  for (const a of document.getAnimations()) if (a.effect.getTiming().iterations !== Infinity && a.playbackRate === 1) a.playbackRate = 1 / slow
}

// While choosing: the seat lights, the types of game round the device, the window below and the way back, as in Home.svelte and App.svelte.
function setChoosing(on, { types = true } = {}) {
  home.classList.toggle('choosing', on)
  map.querySelector('.core b').textContent = on ? 'New game' : 'Battlefield'
  const lights = on ? AROUND[game.count] : []
  const sides = { 4: [1, 1, 0, 0], 2: [1, 0], 6: [] }[game.count] ?? []
  map.querySelectorAll('.seat-light').forEach((light, i) => {
    light.classList.toggle('on', i < lights.length)
    light.classList.toggle('other', game.teams && sides[i] === 0)
    if (i < lights.length) light.style.setProperty('--a', `${lights[i]}deg`)
  })
  if (on) {
    if (types) addTypes()
    document.body.insertAdjacentHTML('beforeend', `<div class="new-game"><h3>Players</h3><div class="counts">${[2, 3, 4, 5, 6].map(n => `<button class="${n === game.count ? 'on' : ''}" ${game.teams && n !== 4 ? 'disabled' : ''}>${n}</button>`).join('')}</div><div class="balance"><button class="check"><i></i><span>Turn order balance<small>Later places scry or get a mana</small></span></button><span class="help">?</span></div><button class="go">To the table</button></div><button class="way">${orb('', false)}</button>`)
    spin(0.8)
  } else {
    const types = map.querySelector('.types')
    types?.classList.add('leaving')
    setTimeout(() => types?.remove(), still() ? 0 : 200 * slow)
    document.querySelectorAll('.new-game, .choosing-way, body > .way').forEach(el => el.remove())
  }
  fit()
  slowDown()
  flowsTo()
}
function addTypes() {
  const angles = typeAngles(TYPES.length)
  const turns = anticlockwiseRound(angles)
  map.insertAdjacentHTML('beforeend', `<div class="types">${TYPES.map((type, i) => `<button class="ring-orb typeorb${Math.abs(angles[i]) < 90 ? ' up' : ''}${type.id === game.type ? ' chosen' : ''}" style="--a:${angles[i]}deg;--i:${i}">${orb(svg(type.icon), turns[i])}<span class="tag"><b>${type.label}</b><small>${lineFor(type.id)}</small></span></button>`).join('')}</div>`)
}
function spin(power) {
  if (!still()) map.querySelector('.device .gear').animate([{ rotate: '0deg' }, { rotate: `${-120 * power}deg` }], { duration: 1300, easing: 'cubic-bezier(.12,.7,.2,1)' })
}

// fit-map.ts
const SIDEWAYS = '(orientation: landscape) and (max-height: 560px)'
function reach(orbs) {
  const d = map.offsetWidth
  const o = parseFloat(getComputedStyle(map).getPropertyValue('--o'))
  const r = d / 2 + o / 2 + 22
  let [above, below, side] = [d / 2 + 20, d / 2 + 20, 0]
  for (const { orb, a, grow } of orbs) {
    const turn = (a * Math.PI) / 180
    const [x, y, half] = [r * Math.sin(turn), -r * Math.cos(turn), (o * grow) / 2]
    const tag = orb.querySelector('.tag')
    const name = tag.offsetHeight + 6 * grow
    const up = orb.classList.contains('up')
    above = Math.max(above, -y + half + (up ? name : 0))
    below = Math.max(below, y + half + (up ? 0 : name))
    side = Math.max(side, Math.abs(x) + Math.max(half, tag.offsetWidth / 2))
  }
  return { above, below, side }
}
function fit() {
  const choosing = home.classList.contains('choosing')
  const d = map.offsetWidth
  const sideways = matchMedia(SIDEWAYS).matches
  if (!choosing) {
    map.style.translate = map.style.scale = ''
    return
  }
  const windowRoom = (document.querySelector('.new-game')?.offsetHeight ?? 0) + 58
  const typeOrbs = [...map.querySelectorAll('.typeorb')].map(orb => ({ orb, a: parseFloat(orb.style.getPropertyValue('--a')), grow: orb.classList.contains('chosen') ? 1.32 : 1 }))
  const { above, below, side } = reach(typeOrbs.length ? typeOrbs : [])
  const right = sideways ? innerWidth / 2 - 56 - home.getBoundingClientRect().left : home.clientWidth
  const [top, bottom] = [12, home.clientHeight - (sideways ? 0 : windowRoom) - 10]
  const s = Math.min(1, (bottom - top) / (above + below), side ? (right / 2 - 8) / side : 1)
  const x = sideways ? right / 2 - (map.offsetLeft + d / 2) : 0
  map.style.translate = `${x}px ${top + (bottom - top - (above + below) * s) / 2 + above * s - (map.offsetTop + d / 2)}px`
  map.style.scale = String(s)
}

// flight.ts: an orb flies from `from` to where it is, `lift` px up in the middle. `pause` stops it there, for a still.
function flyIn(el, from, lift, pause) {
  el.getAnimations().forEach(a => a.cancel())
  const to = el.getBoundingClientRect()
  const [dx, dy] = [from.x + from.width / 2 - (to.x + to.width / 2), from.y + from.height / 2 - (to.y + to.height / 2)]
  const s = from.width / to.width
  const at = (t, lifted) => ({ transform: `translate(${dx * (1 - t)}px, ${dy * (1 - t) - lifted}px) scale(${s + (1 - s) * t})` })
  const flight = el.animate([at(0, 0), { ...at(0.5, lift), offset: 0.5 }, at(1, 0)], { duration: 620 * slow, easing: ease.flight })
  if (pause !== undefined) {
    flight.pause()
    flight.currentTime = 620 * pause
  }
  return flight.finished.catch(() => {})
}
/** Where the way back's orb sits: half visible in the middle of the bottom edge. */
const wayPlace = () => new DOMRect(innerWidth / 2 - 48, innerHeight - 52, 96, 96)

// The demos the gallery's buttons replay.
let busy = false
async function replay() {
  if (busy) return
  busy = true
  const demo = opt('demo')
  if (demo === 'choose') {
    setChoosing(true)
    await sleep(1900 * slow)
    setChoosing(false)
    await sleep(700 * slow)
  } else if (demo === 'fly') await flyPortal(opt('area', 'atlas'))
  else if (demo === 'wayin') {
    const way = document.querySelector('.area .way')
    way.classList.remove('resting')
    await flyIn(way.querySelector('.orb'), portalPlace(), 30)
    way.classList.add('resting')
  }
  busy = false
}
/** The portal's orb flies down to the way back and, a moment later, back up to its place, as on the way to an area and home again. */
async function flyPortal(area) {
  const el = map.querySelector(`.portal[data-area="${area}"] .orb`)
  el.getAnimations().forEach(a => a.cancel())
  const box = el.getBoundingClientRect()
  const way = wayPlace()
  const [dx, dy, s] = [way.x + 48 - (box.x + box.width / 2), way.y + 48 - (box.y + box.height / 2), 96 / box.width]
  const out = el.animate([{ transform: 'none' }, { transform: `translate(${dx / 2}px, ${dy / 2 - 30}px) scale(${(1 + s) / 2})`, offset: 0.5 }, { transform: `translate(${dx}px, ${dy}px) scale(${s})` }], { duration: 620 * slow, easing: ease.flight, fill: 'forwards' })
  await out.finished
  await sleep(600 * slow)
  out.cancel()
  await flyIn(el, way, -30)
}
/** On the area: where Atlas's portal stood on home (L1, 412 by 915). */
const portalPlace = () => new DOMRect(innerWidth / 2 - 154 - 36, innerHeight * 0.63 - 36, 72, 72)

// B5: the strands follow the orbs on the ring (the portals at rest, the type orbs while choosing) and the core.
const flowsSvg = map.querySelector('svg.flows')
const flowLayer = flowsSvg && flows(flowsSvg, opt('bg'), { speed: Number(opt('speed', '1')), still: !opt('bgmove') || still(), dim: opt('black') ? .25 : still() ? .8 : 1 })
function flowsTo() {
  if (!flowLayer) return
  const d = map.offsetWidth, o = parseFloat(getComputedStyle(map).getPropertyValue('--o')), r = d / 2 + o / 2 + 22
  const a1 = parseFloat(getComputedStyle(map).getPropertyValue('--a1'))
  const place = (deg, grow) => ({ x: r * Math.sin((deg * Math.PI) / 180), y: -r * Math.cos((deg * Math.PI) / 180), r: (o / 2) * grow })
  const orbs = home.classList.contains('choosing') && map.querySelector('.typeorb')
    ? typeAngles(TYPES.length).map((a, i) => place(a, TYPES[i].id === game.type ? 1.32 : 1))
    : portals.map(([, side]) => place(side * a1, 1))
  flowLayer.setNodes([{ x: 0, y: 0, r: d * .28 }, ...orbs])
}
flowsTo()
addEventListener('resize', flowsTo)

// B6: a few pipes from the screen's edges into the sockets where the portals stand, drawn once (at rest, before choosing moves the map).
const pipesLayer = map.querySelector('.pipes')
if (pipesLayer) {
  const d = map.offsetWidth, o = parseFloat(getComputedStyle(map).getPropertyValue('--o')), r = d / 2 + o / 2 + 22
  const a1 = (parseFloat(getComputedStyle(map).getPropertyValue('--a1')) * Math.PI) / 180
  const box = map.getBoundingClientRect(), [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2]
  const sockets = [0, -1, 1].map(side => ({ x: r * Math.sin(side * a1), y: -r * Math.cos(side * a1) }))
  pipes(pipesLayer, opt('bg'), { sockets, screen: { left: -cx, top: -cy, width: innerWidth, height: innerHeight }, speed: Number(opt('speed', '1')), still: !opt('bgmove') || still(), dim: opt('black') ? .25 : still() ? .8 : 1 })
}

// The view.
const view = opt('view', 'home')
if (view === 'area') {
  home.remove()
  document.body.insertAdjacentHTML('afterbegin', `<div class="area"><h2>Atlas</h2>${'<div class="row"></div>'.repeat(9)}<button class="way${opt('moment') === 'flying' ? '' : ' resting'}">${orb(svg(ICONS.atlas), false)}</button></div>`)
  document.querySelector('.area .way').style.setProperty('--icon', '22px')
}
if (view === 'choosing') setChoosing(true, { types: opt('moment') !== 'between' })

addEventListener('message', event => {
  if (event.data?.replay) {
    slow = event.data.slow ?? 1
    void replay()
  }
})
map.addEventListener('click', event => {
  if (event.target.closest('.core')) {
    slow = 1
    setChoosing(!home.classList.contains('choosing'))
  }
  const portal = event.target.closest('.portal')
  if (portal && !busy) {
    busy = true
    void flyPortal(portal.dataset.area).then(() => (busy = false))
  }
})

// Stills: an orb on its way, stopped half way; and the close-up of the device (1.6 times as big).
document.fonts.ready.then(() => {
  fit()
  const moment = opt('moment')
  if (moment === 'away') {
    const area = Object.keys(sides).find(a => sides[a] === -1)
    flyIn(map.querySelector(`.portal[data-area="${area}"] .orb`), wayPlace(), -30, 0.45)
  }
  if (moment === 'flying') flyIn(document.querySelector('.area .way .orb'), portalPlace(), 30, 0.5)
  if (opt('closeup')) {
    // The map's own transition would let it slide there; the close-up is a picture.
    map.style.transition = 'none'
    fit()
    const box = map.getBoundingClientRect()
    const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2]
    home.style.transformOrigin = `${cx}px ${cy}px`
    home.style.transform = `translate(${innerWidth / 2 - cx}px, ${innerHeight / 2 - cy}px) scale(1.6)`
  }
})
