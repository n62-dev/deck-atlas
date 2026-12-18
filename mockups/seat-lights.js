// Seat lights mockup (2026-12-18): where the lights for the seats of a new game go on the atlas device now that its band carries Norman's
// turning 8-point star (et-47). Each card is one option, drawn live as on home while a new game is chosen: the device (Device.svelte), the
// beams and the three type orbs (Sockets.svelte, TypeOrbs.svelte), the core and the lights (SeatLights.svelte). The bar on top sets the
// number of players, how fast the ring turns and whether the window is open, for every card at once. Plain script, opens from file://.
const $ = (selector, el = document) => el.querySelector(selector)
const $$ = (selector, el = document) => [...el.querySelectorAll(selector)]

/** Once round, as Device.svelte (80 s, anticlockwise). */
const TURN = 80_000
/** Where each seat is round the device today (AROUND in src/features/battlefield/table-layout.ts), clockwise from the top. */
const AROUND = { 2: [0, 180], 3: [300, 60, 180], 4: [315, 45, 135, 225], 5: [315, 45, 110, 180, 250], 6: [320, 40, 90, 140, 220, 270] }
/** The six seats of the 6-player table. */
const SIX_SEATS = AROUND[6]
/**
 * The table has eight places: four corners, the middles of the long sides and the two short ends. Every layout's seats fall on them
 * (placesFor in table-layout.ts): 2 the ends; 3 the top corners and the bottom end; 4 the corners; 5 the top corners, the long middles and the
 * bottom end; 6 the corners and the long middles. They are 45° apart, as the star's tips are.
 */
const PLACES8 = [0, 45, 90, 135, 180, 225, 270, 315]
const SEAT8 = { 2: [0, 180], 3: [315, 45, 180], 4: [315, 45, 135, 225], 5: [315, 45, 90, 180, 270], 6: [315, 45, 90, 135, 225, 270] }
/** Where the three type orbs stand (typeAngles in device-family.js); Free-for-all at the top, Duel at 120°. */
const TYPES = [0, 120, 240]

const S = { players: 4, speed: 10, d: 200, open: true, orbs: true, numbers: true, black: false, cycle: false }
try { Object.assign(S, JSON.parse(localStorage.getItem('seat-lights'))) } catch { /* first visit */ }
const params = new URLSearchParams(location.search)
for (const [key, value] of params) if (key in S) S[key] = typeof S[key] === 'boolean' ? value === '1' : +value
const save = () => { try { localStorage.setItem('seat-lights', JSON.stringify(S)) } catch { /* file:// may refuse */ } }

const mod = (a, m) => ((a % m) + m) % m
const near = (a, b) => Math.abs(mod(a - b + 180, 360) - 180)
const xy = (r, deg) => [r * Math.sin(deg * Math.PI / 180), -r * Math.cos(deg * Math.PI / 180)].map(v => v.toFixed(2)).join(' ')
const arc = (r, from, to) => `M${xy(r, from)}A${r} ${r} 0 0 1 ${xy(r, to)}`
/** px on the screen to the device's units (it is drawn in -100 to 100). */
const unit = () => 200 / S.d

/** The star of Device.svelte with `points` tips (8 there): tips at 96.5, dips at 81.5, the sides bowed in by a cube; a tip at `offset`. */
function starPath(points, offset = 0) {
  const period = 360 / points
  const at = []
  for (let deg = 0; deg < 360; deg += 0.5) {
    const tip = Math.abs(((deg / period) % 1) * 2 - 1)
    at.push(xy(81.5 + 15 * tip ** 3, deg + offset))
  }
  return `M${at.join('L')}Z`
}
/** A piece of the 8-point star round its tip at `p`, `half` degrees each way; `close` runs back along the dips (a filled point). */
function tipPath(p, half, close = false) {
  const at = []
  for (let deg = -half; deg <= half; deg += 0.5) at.push(xy(81.5 + 15 * (1 - Math.abs(deg) / 22.5) ** 3, p + deg))
  return `M${at.join('L')}${close ? 'Z' : ''}`
}
/**
 * J's inner ring while choosing: the strip between the arcs (71) and the whitish groove (77.5) fills soft blue, under the lines, and a small
 * white touch on it turns with the ring: a comet (a short bright arc with a fading tail), a thin white edge, a faint shimmer, or ticks.
 */
const STRIP = { r: 74.25, width: 6.5 }
function accentSvg(look) {
  const { r } = STRIP
  if (look === 'comet') return [0, 120, 240].map(s => Array.from({ length: 8 }, (_, i) =>
    `<path class="accent" style="opacity:${((i + 1) / 8) ** 1.6}" d="${arc(r, s + 60 + i * 3, s + 60 + (i + 1) * 3 + 0.3)}"/>`).join('')).join('')
  if (look === 'edge') return `<circle class="accent edge" r="${r - STRIP.width / 2 + 0.6}"/>`
  if (look === 'shimmer') return [20, 200].map(s => Array.from({ length: 16 }, (_, i) =>
    `<path class="accent shimmer" style="opacity:${(Math.sin(Math.PI * (i + 0.5) / 16) ** 2 * 0.3).toFixed(3)}" d="${arc(r, s + i * 5, s + (i + 1) * 5 + 0.3)}"/>`).join('')).join('')
  return Array.from({ length: 36 }, (_, i) => `<path class="accent tick" d="M${xy(r - 1.8, i * 10)}L${xy(r + 1.8, i * 10)}"/>`).join('')
}
const gearSvg = (accent = '') => `<svg class="gear" viewBox="-100 -100 200 200">${accent ? `<g class="alive"><circle class="strip" r="${STRIP.r}" stroke-width="${STRIP.width}"/>${accentSvg(accent)}</g>` : ''}<circle class="groove" r="80"/>${[0, 120, 240].map(s =>
  `<path d="${arc(71, s + 9, s + 111)}"/><circle class="stud" r="3.4" cy="-71" transform="rotate(${s})"/>`).join('')}<circle class="detail" r="77.5"/></svg>`

/** Each seat on the nearest free socket within 30°, or none (-1). */
function nearestSockets(sockets, angles) {
  const taken = new Set()
  return angles.map(angle => {
    let best = -1
    sockets.forEach((s, i) => { if (!taken.has(i) && (best < 0 || near(s, angle) < near(sockets[best], angle))) best = i })
    if (best < 0 || near(sockets[best], angle) > 30) return -1
    taken.add(best)
    return best
  })
}
const shiftNote = n => {
  const moved = AROUND[n].map((a, i) => near(a, SEAT8[n][i])).reduce((m, v) => Math.max(m, v), 0)
  return moved ? `${n} players: the seats stand up to ${moved}° from today's even spread (they snap to the table's 8 places).` : ''
}

// ---------- The options ----------
// model(v, n) says what to draw: the ring (`gear`: turns with the clock, or docks at a pose while choosing), the star (its points, which way
// it moves), the lights (sliding to table angles as today, or fixed sockets that only light up), the tips that light (G), and a note.
// Layers: turn (with the clock), dock (to the card's pose while the window is open), ride (with the clock from the moment it opened), still.
const LIGHT = { r: 100, size: 30, rim: 6 }
/** Norman's pick (J): which of the six sockets light up for each count, from the top clockwise in the ring's own frame. */
const BALANCED = { 2: [0, 3], 3: [0, 2, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] }
const FOUR = { a: [0, 1, 3, 4], b: [0, 2, 3, 5], c: [1, 2, 4, 5] }
const OPTIONS = [
  {
    id: 'J', name: 'Norman\u2019s pick', pick: true,
    what: 'A 6-point star with a socket on each tip, always there. Closed, both rings turn together. Open, the inner ring\u2019s strip turns soft blue with a white touch that travels with it, and the ring turns the other way, 3× as fast; the outer ring keeps turning, its sockets filled in balanced patterns, and the lights ride in them.',
    variants: [
      ['accent', 'Touch', [['comet', 'white comets'], ['edge', 'thin white edge'], ['shimmer', 'faint shimmer'], ['ticks', 'white ticks']]],
      ['four', '4 players', [['c', 'open top + bottom'], ['a', 'open 120° + 300°'], ['b', 'open 60° + 240°']]],
    ],
    pros: ['The lights move with the device and never touch the star: each sits on a tip.', 'A new count never moves a light: it fades in or out in its own socket (0.25 s).', 'Balanced patterns: 2 opposite, 3 a triangle, 4 two pairs, 5 all but one, 6 all.'],
    cons: ['The lights no longer say where the seats are at the table.', 'A light passing under the chosen type orb (1.32×, at the top) is overlapped by about 4 px; the other orbs stay clear.'],
    model: (v, n) => ({
      gear: 'inner', accent: v.accent, star: { points: 6, mode: 'turn' },
      lights: { kind: 'sockets', layer: 'turn', sockets: [0, 60, 120, 180, 240, 300], seatOf: n === 4 ? FOUR[v.four] : BALANCED[n], holes: 'always', fadeOnly: true, ...LIGHT },
      note: `Open: the inner ring turns the other way at ${INNER_OPEN}× the outer ring\u2019s speed (once in ${+(TURN / INNER_OPEN / 1000).toFixed(1)} s, the outer once in ${TURN / 1000} s). Closed: both as one.`,
    }),
  },
  {
    id: 'A', name: 'Today, as built',
    what: 'Lights stand at the seats’ table angles (AROUND); the ring and its star turn under them.',
    pros: ['Each light says where its seat is at the table.'],
    cons: ['The star’s tips slide under the lights at places that keep changing.', 'The lights don’t move with the device at all.', 'With another count, lights slide round the rim (4 to 5: two slide, a fifth comes out).'],
    model: (v, n) => ({ gear: 'turn', star: { points: 8, mode: 'turn' }, lights: { kind: 'slide', layer: 'still', angles: AROUND[n], ...LIGHT } }),
  },
  {
    id: 'B', name: 'Norman’s six sockets',
    what: 'Six cut-outs in the band, 60° apart, filled in order from the top; empty ones stay dark.',
    variants: [
      ['band', 'Sockets', [['turn', 'turn with the band'], ['still', 'stand still']]],
      ['star', 'Star', [['8', '8 points'], ['6t', '6 on sockets'], ['6d', '6, sockets in dips'], ['12', '12 points'], ['none', 'none']]],
      ['fill', 'Fill', [['round', 'round'], ['pairs', 'opposite pairs']]],
      ['show', 'Shown', [['always', 'always'], ['choosing', 'only choosing']]],
    ],
    pros: ['A light never slides: another count only lights or darkens a socket.', 'Turning with the band, the lights ride with the device.', '6 or 12 points: tips and sockets line up.'],
    cons: ['Sockets no longer say where a seat is at the table (they turn; 4 players fill 4 of 6, lopsided with "round").', '8 tips and 6 sockets meet only at 0° and 180°: the others sit on the star’s sides.', 'Standing still, the star slides under them again.'],
    model: (v, n) => {
      const order = v.fill === 'pairs' ? [0, 3, 1, 4, 2, 5] : [0, 1, 2, 3, 4, 5]
      const star = { '8': [8, 0], '6t': [6, 0], '6d': [6, 30], '12': [12, 0], none: [0, 0] }[v.star]
      return {
        gear: 'turn', star: { points: star[0], offset: star[1], mode: 'turn' },
        lights: { kind: 'sockets', layer: v.band, sockets: [0, 60, 120, 180, 240, 300], seatOf: order.slice(0, n), holes: v.show, ...LIGHT },
        note: v.fill === 'round' && (n === 4 || n === 5) ? `${n} players, round: the empty sockets are all on one side.` : '',
      }
    },
  },
  {
    id: 'C', name: 'Sockets at the table’s seats',
    what: 'Sockets stand where the seats are at the table; the star stops while choosing, its tips on them (or turns under).',
    variants: [
      ['set', 'Sockets', [['6', '6-player seats'], ['8', 'the 8 places']]],
      ['star', 'Star', [['tips', 'stops, tips on sockets'], ['turn', 'turns under']]],
    ],
    pros: ['Each light still says where its seat is; the places never move.', 'The 8 places are the star’s 8 tips: it can stop with a tip on each.'],
    cons: ['The 6-player seats fit only 4 and 6 players: a duel, 3 and 5 put someone at a short end (0° or 180°), which has no socket (dashed).', 'With the 8 places, 2 to 6 sockets stay empty; the star must stop while choosing.'],
    model: (v, n) => {
      const sockets = v.set === '6' ? SIX_SEATS : PLACES8
      const seatOf = v.set === '6' ? nearestSockets(sockets, AROUND[n]) : SEAT8[n].map(a => PLACES8.indexOf(a))
      const lost = seatOf.map((s, i) => (s < 0 ? i : -1)).filter(i => i >= 0)
      const ends = lost.map(i => `seat ${i + 1} (${AROUND[n][i] === 0 ? 'top' : 'bottom'} end)`).join(' and ')
      return {
        gear: 'turn', star: { points: 8, mode: v.star === 'tips' ? 'dock' : 'turn', dockTo: 0 },
        lights: { kind: 'sockets', layer: 'still', sockets, seatOf, lost: lost.map(i => ({ seat: i, angle: AROUND[n][i] })), holes: 'choosing', ...LIGHT },
        note: lost.length ? `${n} players: no socket for ${ends}.` : v.set === '8' ? shiftNote(n) : n === 4 ? '4 players: the corners, 5° off the tips of a stopped star.' : '',
      }
    },
  },
  {
    id: 'D', name: 'Ride along',
    what: 'Lights come out at the seats’ table angles, then turn with the ring.',
    pros: ['They move with the device; the star never slides under them.', 'Nothing else changes: one more turning layer.'],
    cons: ['After 20 s (a quarter turn) they no longer say where the seats are.', 'Whatever overlap with a tip they came out on stays for as long as the window is open.'],
    model: (v, n) => ({ gear: 'turn', star: { points: 8, mode: 'turn' }, lights: { kind: 'slide', layer: 'ride', angles: AROUND[n], ...LIGHT } }),
  },
  {
    id: 'E', name: 'Off the star',
    what: 'Lights on a track the star never reaches: just outside its tips, on the rings inside the groove, or in the groove.',
    variants: [['track', 'Track', [['outside', 'outside the tips'], ['inner', 'inner ring'], ['groove', 'in the groove']]]],
    pros: ['They never touch the star; table angles kept; the ring stays as it is.'],
    cons: ['Outside: smaller (22 px) and loose from the device, 2 px from the type orbs (the chosen one, larger, overlaps at the top).', 'Inner: small (18 px), crosses the turning arcs and studs.', 'Groove: 10 px, hard to see. All: still don’t move with the device.'],
    model: (v, n) => {
      const k = unit()
      const track = { outside: { r: 97.5 + 11 * k, size: 22, rim: 4 }, inner: { r: 71, size: 18, rim: 3 }, groove: { r: 79, size: 10, rim: 2 } }[v.track]
      return { gear: 'turn', star: { points: 8, mode: 'turn' }, lights: { kind: 'slide', layer: 'still', angles: AROUND[n], ...track } }
    },
  },
  {
    id: 'F', name: 'In the star’s dips', best: true,
    what: 'The table’s 8 places are the star’s 8 dips: while choosing the star turns at most 22.5° to that pose and stops; the lights sit in the dips.',
    variants: [
      ['stop', 'Stops', [['star', 'only the star'], ['ring', 'the whole ring'], ['never', 'star never turns']]],
      ['show', 'Empty', [['plain', 'plain dips'], ['holes', 'dark sockets']]],
    ],
    pros: ['A light never crosses the star: it nests in a dip (on the smallest device, 150 px, its rim just meets the dip\u2019s bottom).', 'Fixed places (Norman’s sockets, 8 because the table and the star have 8): no slide, a light only comes on or goes out, and still says where its seat is.'],
    cons: ['The star (or ring) stops while choosing; home’s spins must turn only the rings, or by 45° steps.', '3 and 5 players: seats move up to 20° from today’s even spread.'],
    model: (v, n) => ({
      gear: v.stop === 'ring' ? 'dock' : 'turn', star: { points: 8, mode: v.stop === 'never' ? 'still' : 'dock', dockTo: 22.5 },
      lights: { kind: 'sockets', layer: 'still', sockets: PLACES8, seatOf: SEAT8[n].map(a => PLACES8.indexOf(a)), holes: v.show === 'holes' ? 'choosing' : 'none', ...LIGHT },
      note: shiftNote(n),
    }),
  },
  {
    id: 'G', name: 'The star lights up',
    what: 'The seats are the star’s tips: the used tips glow blue instead of separate dots. The star stops with its tips on the 8 places.',
    variants: [['look', 'Look', [['line', 'glowing tip'], ['jewel', 'tip and jewel'], ['petal', 'filled point']]]],
    pros: ['The decoration is the display; nothing can collide.', 'Fixed places, no slide, each tip where its seat is.'],
    cons: ['A thin line is harder to see than an 18 px dot (the jewel helps).', 'The star stops while choosing; a path per tip to draw.'],
    model: (v, n) => ({ gear: 'turn', star: { points: 8, mode: 'dock', dockTo: 0 }, tips: { look: v.look, lit: SEAT8[n] }, note: shiftNote(n) }),
  },
  {
    id: 'H', name: 'The star fades',
    what: 'While choosing, the star fades out (or dims); lights as today.',
    variants: [['fade', 'Star', [['0', 'gone'], ['0.35', 'dim']]]],
    pros: ['One line of CSS; nothing to collide with (dim: a faint one).'],
    cons: ['Norman’s new decoration vanishes just while the device is in view.', 'Lights still don’t move with the device and still slide on a new count.'],
    model: (v, n) => ({ gear: 'turn', star: { points: 8, mode: 'turn', fade: v.fade }, lights: { kind: 'slide', layer: 'still', angles: AROUND[n], ...LIGHT } }),
  },
  {
    id: 'I', name: 'A bigger dark cut',
    what: 'Lights as today with a wider rim of home’s grey, so the star clearly runs under them.',
    variants: [['rim', 'Rim', [['10', '10 px'], ['14', '14 px']]]],
    pros: ['A one-number change; the crossing reads as meant.'],
    cons: ['The tips still come and go under the lights at changing places.', 'Bigger dark holes in the ring; lights still don’t move with it.'],
    model: (v, n) => ({ gear: 'turn', star: { points: 8, mode: 'turn' }, lights: { kind: 'slide', layer: 'still', angles: AROUND[n], r: 100, size: 18 + 2 * v.rim, rim: +v.rim } }),
  },
]

// ---------- Drawing ----------
const cards = OPTIONS.map(opt => ({ opt, v: Object.fromEntries((opt.variants || []).map(([key, , choices]) => [key, choices[0][0]])), target: 0 }))
for (const card of cards) for (const [key, value] of params) if (key.startsWith(card.opt.id + '.') && key.slice(2) in card.v) card.v[key.slice(2)] = value

const layer = (mode, inner, extra = '', at = 0) => `<div class="layer ${extra}" data-mode="${mode}" data-at="${at}">${inner}</div>`
const lightHtml = ({ size, rim, r, fadeOnly }, fixed, a = 0) => `<i class="light${fixed ? ' fixed' : ''}${fadeOnly ? ' fade-only' : ''}${size < 16 ? ' tiny' : ''}" style="--size:${size}px;--rim:${rim}px;--r:${r / unit()}px;--a:${a}deg"><b></b></i>`

function build(card) {
  const m = card.opt.model(card.v, S.players)
  card.model = m
  const { star, lights, tips } = m
  const starSvg = star.points ? `<svg viewBox="-100 -100 200 200"><path class="detail" d="${starPath(star.points, star.offset)}"/></svg>` : ''
  const orbR = S.d / 2 + 36 + 22
  let lightLayer = ''
  if (lights?.kind === 'slide') lightLayer = layer(lights.layer, Array.from({ length: 6 }, () => lightHtml(lights, false)).join(''), 'lights')
  if (lights?.kind === 'sockets') {
    lightLayer = layer(lights.layer, lights.sockets.map(a => (lights.holes === 'none' ? '' : `<i class="hole${lights.holes === 'choosing' ? ' choosing-only' : ''}" style="--size:${lights.size}px;--rim:${lights.rim}px;--r:${lights.r / unit()}px;--a:${a}deg"></i>`)
      + lightHtml(lights, true, a)).join(''), 'lights')
  }
  const jewel = p => { const [cx, cy] = xy(96.5, p).split(' '); return `<circle class="jewel" data-p="${p}" r="${4.5 * unit()}" cx="${cx}" cy="${cy}"/>` }
  const tipLayer = tips ? layer('still', `<svg class="tips" viewBox="-100 -100 200 200">${PLACES8.map(p => tips.look === 'petal'
    ? `<path class="petal" data-p="${p}" d="${tipPath(p, 22.5, true)}"/>`
    : `<path class="line" data-p="${p}" d="${tipPath(p, 14)}"/>${tips.look === 'jewel' ? jewel(p) : ''}`).join('')}</svg>`) : ''
  card.stage.innerHTML = `<div class="map">
    <i class="disc"></i>
    ${layer(m.gear, gearSvg(m.accent))}
    ${starSvg ? layer(star.mode, starSvg, `star-layer${star.fade != null ? ' fade' : ''}`, star.dockTo ?? 0) : ''}
    ${TYPES.map(a => `<span class="beam" style="--a:${a}deg;--or:${orbR}px"></span>`).join('')}
    ${tipLayer}${lightLayer}<div class="layer lost-layer" data-mode="still" data-at="0"></div>
    <div class="core">New game</div>
    ${TYPES.map(a => `<span class="orb" style="--a:${a}deg;--or:${orbR}px;--o:72px"></span>`).join('')}
  </div>`
  card.stage.querySelector('.star-layer')?.style.setProperty('--fade', star.fade ?? 1)
  card.layers = $$('.layer', card.stage).map(el => ({ el, mode: el.dataset.mode, at: +el.dataset.at }))
  dockTarget(card)
  update(card)
}

/** The seats of the current count: which lights are on, where, with their numbers; the chosen orb; the note. */
function update(card) {
  const n = S.players
  const m = card.opt.model(card.v, n)
  card.model = m
  const { lights, tips } = m
  if (lights?.kind === 'slide') {
    $$('.light', card.stage).forEach((light, i) => {
      light.classList.toggle('on', i < n)
      light.style.setProperty('--a', `${lights.angles[i] ?? 0}deg`)
      light.querySelector('b').textContent = i + 1
    })
  }
  if (lights?.kind === 'sockets') {
    $$('.light', card.stage).forEach((light, socket) => {
      const seat = lights.seatOf.indexOf(socket)
      light.classList.toggle('on', seat >= 0)
      if (seat >= 0) light.querySelector('b').textContent = seat + 1
    })
    $('.lost-layer', card.stage).innerHTML = (lights.lost || []).map(({ seat, angle }) =>
      `<i class="lost" style="--size:${lights.size}px;--r:${lights.r / unit()}px;--a:${angle}deg"></i>`).join('')
  }
  if (tips) $$('.tips [data-p]', card.stage).forEach(el => el.classList.toggle('on', tips.lit.includes(+el.dataset.p)))
  $$('.orb', card.stage).forEach((orb, i) => {
    orb.classList.toggle('chosen', i === (n === 2 ? 1 : 0))
    orb.style.setProperty('--grow', orb.classList.contains('chosen') ? 1.32 : 1)
  })
  $('.core', card.stage).textContent = S.open ? 'New game' : 'Battlefield'
  card.note.textContent = m.note || ''
}

// ---------- Turning ----------
// The ring turns where the clock says, sped up by S.speed. `clock` grows without wrapping, so a dock can ease to its pose and back.
let simStart = params.has('t') ? +params.get('t') : Date.now()
let simulated = 0
let last = performance.now()
const clock = () => -(mod(simStart, TURN) + simulated) / TURN * 360
let openedAt = clock()
let mix = S.open ? 1 : 0
let mixFrom = mix
let mixSince = -1e9
/** J's inner ring: with the outer one, as one, while closed; while open the other way and 3 times as fast (eased with the window). */
const INNER_OPEN = 3
let inner = clock()
let previous = inner

/** The pose a docking star turns to: the next one ahead in its turn (anticlockwise), a whole number of periods from dockTo. */
function dockTarget(card) {
  const star = card.model.star
  if (!star || star.mode !== 'dock') return
  const now = clock()
  card.target = S.open ? now - mod(now - star.dockTo, 360 / star.points) : now + (mod(card.target - now + 180, 360) - 180)
}
const ease = t => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, t)))) / 2

function frame(now) {
  simulated += (now - last) * S.speed
  last = now
  const c = clock()
  mix = mixFrom + ((S.open ? 1 : 0) - mixFrom) * ease((now - mixSince) / 700)
  inner += (c - previous) * (1 - (1 + INNER_OPEN) * mix)
  previous = c
  for (const card of cards) {
    for (const { el, mode, at } of card.layers) {
      const angle = mode === 'turn' ? c : mode === 'inner' ? inner : mode === 'dock' ? c + mix * (card.target - c) : mode === 'ride' ? c - openedAt : at
      el.style.transform = `rotate(${angle}deg)`
      el.style.setProperty('--g', `${angle}deg`)
    }
  }
  requestAnimationFrame(frame)
}

// ---------- The page ----------
function cardHtml({ id, name, what, variants = [], pros, cons, best, pick }) {
  return `<article class="card${best || pick ? ' best' : ''}" data-id="${id}">
    <h2><i>${id}</i> · ${name}${best ? '<em>recommended</em>' : ''}${pick ? '<em>chosen 2026-12-18</em>' : ''}</h2>
    <p class="what">${what}</p>
    ${variants.map(([key, label, choices]) => `<div class="variant"><span class="label">${label}</span><div class="chips">${choices.map(([value, text]) =>
      `<button data-key="${key}" data-value="${value}">${text}</button>`).join('')}</div></div>`).join('')}
    <div class="stage"></div>
    <p class="note"></p>
    <ul>${pros.map(p => `<li class="pro">${p}</li>`).join('')}${cons.map(c => `<li class="con">${c}</li>`).join('')}</ul>
  </article>`
}

/** The table of the current count as on the phone, seats numbered in turn order (placesFor and rowsFor in table-layout.ts). */
function tableSvg(n) {
  const [w, h, g] = [48, 84, 3]
  if (n === 2) return `<svg id="table" width="${w + 4}" height="${h + 4}" viewBox="-2 -2 ${w + 4} ${h + 4}"><rect class="phone" width="${w}" height="${h}" rx="6"/>`
    + [0, 1].map(i => `<rect x="${g}" y="${g + i * h / 2}" width="${w - 2 * g}" height="${h / 2 - 2 * g}" rx="3"/><text x="${w / 2}" y="${h / 4 + i * h / 2}">${i + 1}</text>`).join('') + '</svg>'
  const per = Math.floor(n / 2)
  const rows = [...Array(per).fill(1), ...(n === 3 ? [0.6] : n % 2 ? [1] : [])]
  const sum = rows.reduce((a, b) => a + b, 0)
  const top = rows.map((_, i) => rows.slice(0, i).reduce((a, b) => a + b, 0) / sum * h)
  const tall = rows.map(r => r / sum * h)
  const places = [['L', 0], ...Array.from({ length: per }, (_, i) => ['R', i]), ...(n % 2 ? [['B', per]] : []), ...Array.from({ length: per - 1 }, (_, i) => ['L', per - 1 - i])]
  return `<svg id="table" width="${w + 4}" height="${h + 4}" viewBox="-2 -2 ${w + 4} ${h + 4}"><rect class="phone" width="${w}" height="${h}" rx="6"/>` + places.map(([side, row], i) => {
    const x = side === 'R' ? w / 2 : 0
    const width = side === 'B' ? w : w / 2
    return `<rect x="${x + g}" y="${top[row] + g}" width="${width - 2 * g}" height="${tall[row] - 2 * g}" rx="3"/><text x="${x + width / 2}" y="${top[row] + tall[row] / 2}">${i + 1}</text>`
  }).join('') + '</svg>'
}

const chips = (key, choices) => `<div class="chips" data-global="${key}">${choices.map(([value, text]) => `<button data-value="${value}">${text}</button>`).join('')}</div>`
function barHtml() {
  return `<div class="group"><span class="label">Players</span>${chips('players', [2, 3, 4, 5, 6].map(n => [n, n]))}<button class="toggle" data-toggle="cycle">cycle</button></div>
    <div class="group" id="table-box"></div>
    <div class="group"><span class="label">Ring</span>${chips('speed', [[0, 'stop'], [1, '1× (clock)'], [10, '10×'], [40, '40×']])}</div>
    <div class="group"><span class="label">Device</span>${chips('d', [[150, '150 px'], [200, '200 px'], [280, '280 px']])}</div>
    <div class="group"><button class="toggle" data-toggle="open">New game window open</button><button class="toggle" data-toggle="orbs">type orbs</button>
      <button class="toggle" data-toggle="numbers">seat numbers</button><button class="toggle" data-toggle="black">AMOLED black</button></div>`
}

function showBar() {
  $$('[data-global]').forEach(group => $$('button', group).forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.value === S[group.dataset.global]))))
  $$('[data-toggle]').forEach(b => b.setAttribute('aria-pressed', String(S[b.dataset.toggle])))
  $('#table-box').innerHTML = tableSvg(S.players)
  document.body.classList.toggle('choosing', S.open)
  document.body.classList.toggle('no-orbs', !S.orbs)
  document.body.classList.toggle('no-numbers', !S.numbers)
  document.documentElement.classList.toggle('black', S.black)
  document.documentElement.style.setProperty('--d', `${S.d}px`)
}
function showVariants(card) {
  $$('.variant button', card.el).forEach(b => b.setAttribute('aria-pressed', String(card.v[b.dataset.key] === b.dataset.value)))
}

$('#bar').innerHTML = barHtml()
$('#options').innerHTML = OPTIONS.map(cardHtml).join('')
for (const card of cards) {
  card.el = $(`[data-id="${card.opt.id}"]`)
  card.stage = $('.stage', card.el)
  card.note = $('.note', card.el)
  card.el.addEventListener('click', event => {
    const b = event.target.closest('[data-key]')
    if (!b) return
    card.v[b.dataset.key] = b.dataset.value
    showVariants(card)
    build(card)
  })
  showVariants(card)
}
showBar()
cards.forEach(build)

function setPlayers(n) {
  S.players = n
  showBar()
  cards.forEach(update)
}
$('#bar').addEventListener('click', event => {
  const chip = event.target.closest('[data-value]')
  const toggle = event.target.closest('[data-toggle]')
  if (chip) {
    const key = chip.closest('[data-global]').dataset.global
    S[key] = +chip.dataset.value
    if (key === 'players') setPlayers(S.players)
    if (key === 'd') { showBar(); cards.forEach(build) }
  }
  if (toggle) {
    const key = toggle.dataset.toggle
    S[key] = !S[key]
    if (key === 'open') {
      mixFrom = mix
      mixSince = performance.now()
      if (S.open) openedAt = clock()
      cards.forEach(dockTarget)
      cards.forEach(update)
    }
  }
  showBar()
  save()
})
setInterval(() => { if (S.cycle) setPlayers(S.players === 6 ? 2 : S.players + 1) }, 2500)
requestAnimationFrame(frame)
