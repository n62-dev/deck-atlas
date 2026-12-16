// The game table of the device family mockup (point 3): 2 to 6 players and Two-Headed Giant, with the four buttons round the device as small
// orbs. Seats and rows follow src/features/battlefield/table-layout.ts. With "Show what to keep clear" on, whatever an orb covers turns red.
const TORBS = [['menu', 'Menu'], ['plane', 'Planechase'], ['dice', 'Dice'], ['mana', 'Mana']]
const FACING = { left: 90, right: -90, bottom: 0, top: 180 }
const T = { active: 0, plane: false, life: [] }

function placesFor(count) {
  if (count === 2) return [{ side: 'top', row: 1 }, { side: 'bottom', row: 2 }]
  const perSide = Math.floor(count / 2)
  return [{ side: 'left', row: 1 }, ...Array.from({ length: perSide }, (_, i) => ({ side: 'right', row: i + 1 })),
    ...(count % 2 ? [{ side: 'bottom', row: perSide + 1 }] : []), ...Array.from({ length: perSide - 1 }, (_, i) => ({ side: 'left', row: perSide - i }))]
}
function rowsFor(count) {
  if (count === 2) return '1fr 1fr'
  const perSide = Math.floor(count / 2)
  return [...Array(perSide).fill('1fr'), ...(count === 3 ? ['.6fr'] : count % 2 ? ['1fr'] : [])].join(' ')
}
const gridArea = ({ side, row }) => side === 'bottom' || side === 'top' ? `${row} / 1 / auto / span 2` : `${row} / ${side === 'left' ? 1 : 2}`
/** The edge of a tile under the strip in the middle, seen from its player; what stands there moves inwards. */
function underStrip(places, i) {
  const { side, row } = places[i]
  if (places.length >= 5) return side === 'bottom' ? null : 'top'
  if (places.length === 2 || (side === 'bottom' && row === 2)) return 'top'
  if (row > 2 || side === 'bottom') return null
  return (side === 'left') === (row === 1) ? 'right' : 'left'
}

function renderTable() {
  const teams = OPT.players === 'hg', count = teams ? 4 : +OPT.players, places = placesFor(count), slim = count >= 5
  if (T.life.length !== count) T.life = Array(count).fill(teams ? 60 : 40)
  T.active %= count
  const stage = $('#stage'), d = Math.min(stage.clientWidth * .6, stage.clientHeight * .33, 280)
  const table = $('#ftable')
  table.className = slim ? 'slim' : ''
  table.style.gridTemplateRows = rowsFor(count)
  table.style.setProperty('--size', `${d * .56}px`)
  table.style.setProperty('--bar', `${Math.max(44, d * .224)}px`)
  const depth = Math.floor(count / 2) + count % 2
  // The arc that points at whose turn it is lies on the grey ring round the big button, inside the orbs: further out, with 3 players it
  // runs into the life of the player at the bottom, whose tile begins right under the button.
  const mark = d * .56 / 2 + 4
  table.innerHTML = places.map((place, i) => `<div class="seat ${place.side} ${underStrip(places, i) ? `strip-${underStrip(places, i)}` : ''}" data-seat="${i}" style="grid-area:${gridArea(place)}">
      <div class="face"><button class="half minus" data-life="${i}" data-by="-1" aria-label="${WHO[i]} minus one"><span>−</span></button><button class="half plus" data-life="${i}" data-by="1" aria-label="${WHO[i]} plus one"><span>+</span></button>
      <div class="name"><b>${WHO[i]}</b></div><div class="life"><span>${T.life[i]}</span></div>
      <div class="bar"><button class="field" style="--depth:${count === 2 ? 2 : depth}" data-tap="${WHO[i]}'s small field">${'<i></i>'.repeat(count === 2 ? 2 : depth * 2)}</button></div></div></div>`).join('')
    + `<div id="fcentre"><svg class="joins" aria-hidden="true"></svg><svg class="turnmark" aria-hidden="true"><path d="${arc(mark, -28, 28)}"/><circle r="3" cy="${-mark}"/></svg>
      <button class="big" id="end-turn"><span><small>Turn ${T.turn ?? 1}</small><b>End turn</b></span></button>
      ${TORBS.map(([id, label], i) => `<button class="torb ${id === 'dice' || id === 'mana' ? 'later' : ''} ${id === 'plane' && T.plane ? 'on' : ''}" data-torb="${id}" aria-label="${label}">${orbHtml(MORE[id], { ring: 88, groove: 96, stud: 8, ccw: anticlockwise(count)[i] })}</button>`).join('')}</div>`
  requestAnimationFrame(() => placeCentre(places, teams))
}

/** Puts the device where the tiles meet, the four orbs round it, and the light into whoever's turn it is. */
function placeCentre(places, teams) {
  const table = $('#ftable'), count = places.length, slim = count >= 5, box = table.getBoundingClientRect()
  const tiles = $$('.seat', table).map(tile => tile.getBoundingClientRect())
  const rowTwo = tiles[places.findIndex(place => place.row === 2)]
  const x = box.width / 2, y = slim ? rowTwo.y + rowTwo.height / 2 - box.y : rowTwo.y - 2.5 - box.y
  const centre = $('#fcentre')
  centre.style.setProperty('--x', `${x}px`)
  centre.style.setProperty('--y', `${y}px`)
  const size = parseFloat(table.style.getPropertyValue('--size')), bar = parseFloat(table.style.getPropertyValue('--bar'))
  const long = rowTwo.height + 22
  table.style.setProperty('--long', `${long}px`)
  const slots = orbSlots(count, { size, bar, long, rowTop: rowTwo.y - box.y - 2.5 - y, rowBottom: rowTwo.bottom - box.y + 2.5 - y })
  $$('.torb', centre).forEach((orb, i) => { orb.style.setProperty('--ox', `${slots[i][0]}px`); orb.style.setProperty('--oy', `${slots[i][1]}px`) })
  $('.joins', centre).innerHTML = joins(slots, slim ? long : 0)
  // Whose turn it is: one seat, or both of a team (the left column is one team, the right the other).
  const lit = teams ? places.map((place, i) => i).filter(i => (places[i].side === 'left') === (T.active % 2 === 0)) : [T.active]
  const mx = box.x + x, my = box.y + y
  $$('.seat', table).forEach((tile, i) => {
    tile.classList.toggle('turn', lit.includes(i))
    tile.style.setProperty('--lx', `${(mx - tiles[i].x) / tiles[i].width * 100}%`)
    tile.style.setProperty('--ly', `${(my - tiles[i].y) / tiles[i].height * 100}%`)
  })
  const ax = lit.reduce((sum, i) => sum + tiles[i].x + tiles[i].width / 2, 0) / lit.length - mx, ay = lit.reduce((sum, i) => sum + tiles[i].y + tiles[i].height / 2, 0) / lit.length - my
  const towards = Math.atan2(ax, -ay) * 180 / Math.PI
  if (slim) slimMark($('.turnmark', centre), bar, long, towards)
  else $('.turnmark', centre).style.rotate = `${towards}deg`
  // The big button stands upright for whoever's turn it is; a team in Two-Headed Giant sits on one long side.
  const face = FACING[places[lit[0]].side]
  $('.big span', centre).style.setProperty('--face', `${face}deg`)
  $('.big', centre).classList.toggle('sideways', Math.abs(face) === 90)
  checkCovers()
}

/**
 * The slim bar's turn mark: the blue line and dot on the grey ring round the bar, `SLIM_MARK` px off its edge. It lies where a line
 * from the bar's middle towards whoever's turn it is meets the ring, and reaches half the bar's width along the ring each way: on the end
 * for the seat at the bottom, round a corner for a seat in a corner, along the side for a seat beside the bar. It is finer than the round
 * button's (2 px, a dot of 1.5 px radius, slim-table rule in family-table.css): the names beside the bar begin 4.1 px from its edge.
 */
const SLIM_MARK = 2.5
function slimMark(svg, bar, long, towards) {
  const points = ringPoints(bar / 2 + SLIM_MARK, long / 2 + SLIM_MARK, bar * .35 + SLIM_MARK)
  const turn = a => ((a - towards) % 360 + 540) % 360 - 180
  const at = points.reduce((best, [x, y], i) => Math.abs(turn(Math.atan2(x, -y) * 180 / Math.PI)) < Math.abs(turn(Math.atan2(points[best][0], -points[best][1]) * 180 / Math.PI)) ? i : best, 0)
  const reach = Math.round(bar / 2), n = points.length
  const part = Array.from({ length: 2 * reach + 1 }, (_, k) => points[(at - reach + k + n) % n])
  svg.style.rotate = '0deg'
  $('path', svg).setAttribute('d', `M${part.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`)
  $('circle', svg).setAttribute('r', 1.5)
  $('circle', svg).setAttribute('cx', points[at][0])
  $('circle', svg).setAttribute('cy', points[at][1])
}
/** A rounded rectangle round the middle, half `a` wide and half `b` high with corners of radius `r`: a point every px, clockwise from the top. */
function ringPoints(a, b, r) {
  const points = []
  const line = (x1, y1, x2, y2) => { const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1))); for (let i = 0; i < n; i++) points.push([x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n]) }
  const corner = (cx, cy, from) => { const n = Math.round(r * Math.PI / 2); for (let i = 0; i < n; i++) { const t = (from + 90 * i / n) * Math.PI / 180; points.push([cx + r * Math.sin(t), cy - r * Math.cos(t)]) } }
  line(0, -b, a - r, -b); corner(a - r, -b + r, 0); line(a, -b + r, a, b - r); corner(a - r, b - r, 90)
  line(a - r, b, -a + r, b); corner(-a + r, b - r, 180); line(-a, b - r, -a, -b + r); corner(-a + r, -b + r, 270); line(-a + r, -b, 0, -b)
  return points
}

/**
 * Where the four orbs stand, from the middle of the device, in px: menu, Planechase, dice, mana.
 * "strip": as built, a row with the big button. "cross": top, left, right, bottom. "lines": on the lines between the tiles, which differ with
 * the number of players: both lines through the middle with 4, up and sideways with 3, sideways with 2. The slim bar of 5 and 6 players has
 * them at its two ends, on the lines between the rows.
 */
function orbSlots(count, { size, bar, long, rowTop, rowBottom }) {
  const gap = 8, step = 44 + 6
  if (count >= 5) {
    const h = long / 2, x = bar / 2 + gap + 22, up = -(h + 3 + 22)
    if (OPT.orbs === 'strip') return count === 5 ? [0, 1, 2, 3].map(i => [0, up - i * 47]) : [[0, up - 47], [0, up], [0, -up], [0, 47 - up]]
    if (OPT.orbs === 'cross') return [[0, up - 5], [-x, 0], [x, 0], [0, 5 - up]]
    return [[-x, rowTop], [x, rowTop], [-x, rowBottom], [x, rowBottom]]
  }
  const r = size / 2 + gap + 22, near = size / 2 + 3 + 22
  if (OPT.orbs === 'strip') return [[-near - 47, 0], [-near, 0], [near, 0], [near + 47, 0]]
  if (OPT.orbs === 'cross' || count === 4) return [[0, -r], [-r, 0], [r, 0], [0, r]]
  if (count === 3) return [[0, -r], [-r, 0], [r, 0], [0, -r - step]]
  return [[-r - step, 0], [-r, 0], [r, 0], [r + step, 0]]
}

/**
 * What holds the four orbs, now that the device's turning ring is gone from the table. "spokes" and "groove": each orb joined to the big
 * button by a short bar from the button's middle (from its middle line for the slim bar), and a dark grey ring round the button. "beads":
 * a still ring through the middles of the orbs next to the button, and straight on to an orb further out; along the row lines for the
 * slim bar. `long` is the slim bar's length, 0 for the round button.
 */
function joins(slots, long) {
  if (OPT.orbs === 'strip') return ''
  const line = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`
  const toButton = ([x, y]) => line(0, Math.max(-long / 2, Math.min(long / 2, y)), x, y)
  if (OPT.link !== 'beads') return slots.map(toButton).join('')
  if (long) return slots.map(([x, y]) => slots.some(([u, v]) => v === y && u !== x) ? line(-Math.abs(x), y, Math.abs(x), y) : toButton([x, y])).join('')
  const ring = Math.min(...slots.map(([x, y]) => Math.hypot(x, y)))
  return `<circle r="${ring}"/>` + slots.map(([x, y]) => { const far = Math.hypot(x, y); return far > ring + 1 ? line(x * ring / far, y * ring / far, x, y) : '' }).join('')
}

/** Which of the four orbs turn anticlockwise, so that neighbours turn opposite ways: the cross, 2 players in a row and the slim bar's
 *  corners all alternate as menu and mana one way, Planechase and dice the other. With 3 players mana stands above menu, beside nothing else. */
const anticlockwise = count => OPT.orbs === 'lines' && count === 3 ? [false, true, true, true] : [false, true, true, false]

/** Marks what an orb covers: names, life, − and +, small fields; and an orb that leaves the table or lies on the big button or another orb. */
function checkCovers() {
  const table = $('#ftable')
  $$('.hit', table).forEach(el => el.classList.remove('hit'))
  const reach = ({ x, y }, q) => Math.hypot(Math.max(q.left - x, 0, x - q.right), Math.max(q.top - y, 0, y - q.bottom))
  const guards = $$('.name b, .life span, .half span, .field', table)
  // The joins and the arc for whose turn it is, as points every 2 px, each with how far its stroke reaches; the arc turns round the middle.
  const origin = $('#fcentre').getBoundingClientRect(), turned = parseFloat($('.turnmark', table)?.style.rotate) * Math.PI / 180 || 0
  const pointsOf = el => {
    const spin = el.closest('.turnmark') ? turned : 0, half = el.matches('circle.dot, .turnmark circle') ? +el.getAttribute('r') : parseFloat(getComputedStyle(el).strokeWidth) / 2
    const length = el.matches('.turnmark circle') ? 0 : el.getTotalLength(), points = []
    for (let at = 0; at <= length; at += 2) {
      const p = el.matches('.turnmark circle') ? { x: +el.getAttribute('cx') || 0, y: +el.getAttribute('cy') } : el.getPointAtLength(at)
      points.push({ x: origin.x + p.x * Math.cos(spin) - p.y * Math.sin(spin), y: origin.y + p.x * Math.sin(spin) + p.y * Math.cos(spin), half })
    }
    return points
  }
  const orbBoxes = $$('.torb', table).map(orb => orb.getBoundingClientRect())
  const joinsCross = $$('.joins > *, .turnmark > *', table).filter(el => pointsOf(el).some(c => {
    const hits = guards.filter(g => reach(c, g.getBoundingClientRect()) < c.half)
    hits.forEach(g => g.classList.add('hit'))
    // The arc must also keep off the orbs (the joins run into them on purpose).
    const onOrb = el.closest('.turnmark') && orbBoxes.some(b => Math.hypot(c.x - b.x - b.width / 2, c.y - b.y - b.height / 2) < b.width / 2 + c.half)
    return hits.length > 0 || onOrb
  }))
  const outside = table.getBoundingClientRect(), big = $('#end-turn').getBoundingClientRect()
  const circles = $$('.torb', table).map(orb => { const b = orb.getBoundingClientRect(); return { orb, x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 } })
  let bad = joinsCross.length
  for (const c of circles) {
    const hits = guards.filter(g => reach(c, g.getBoundingClientRect()) < c.r - .5)
    hits.forEach(g => g.classList.add('hit'))
    const off = c.x - c.r < outside.left || c.x + c.r > outside.right || c.y - c.r < outside.top || c.y + c.r > outside.bottom
    const crowded = reach(c, big) < c.r - 1 || circles.some(o => o !== c && Math.hypot(o.x - c.x, o.y - c.y) < o.r + c.r - 1)
    c.orb.classList.toggle('bad', hits.length > 0 || off || crowded)
    if (hits.length || off || crowded) bad++
  }
  $('#badge').textContent = OPT.boxes ? bad ? `${bad} orbs or lines cover something` : 'The orbs cover nothing' : ''
  $('#badge').classList.toggle('bad', bad > 0)
  return bad
}

function tableTap(el) {
  if (el.dataset.life) { T.life[el.dataset.life] += +el.dataset.by; el.closest('.seat').querySelector('.life span').textContent = T.life[el.dataset.life]; return }
  if (el.id === 'end-turn') { T.active++; T.turn = (T.turn ?? 1) + (T.active % (OPT.players === 'hg' ? 2 : +OPT.players) === 0 ? 1 : 0); return renderTable() }
  if (el.dataset.torb === 'menu') return void ($('#fmenu').hidden = false)
  if (el.dataset.torb === 'plane') { T.plane = !T.plane; toast(T.plane ? 'Planechase is on' : 'Planechase is off'); return renderTable() }
  if (el.dataset.torb) return toast(`${el.getAttribute('aria-label')} come${el.dataset.torb === 'dice' ? '' : 's'} later`)
  if (el.id === 'leave') { $('#fmenu').hidden = true; T.life = []; T.turn = 1; T.active = 0; return jump('home') }
  if (el.id === 'keep') $('#fmenu').hidden = true
}
