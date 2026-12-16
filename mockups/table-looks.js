// Game table: light falls on whoever's turn it is. With AMOLED mode on, everything wanders slowly and
// what nobody needs is hidden. With it off, everything stays where it is. 2-game.html calls afterShow() after every change.
const GOLDEN = 1.618, PACE = .5                      // pixels a second; up and down is slower by the golden ratio
const LASTS = 5000                                   // how long hidden things stay after a touch
let clock = Math.random() * 3000
const lightUp = (el, name) => { el.classList.add(name); clearTimeout(el[name]); el[name] = setTimeout(() => el.classList.remove(name), LASTS) }

/** Back and forth at a steady speed; a sine or a circle would linger at the ends. Without AMOLED mode always the middle. */
function sway(distance, room) {
  if (!LOOKS.amoled || room <= 0) return room / 2
  const at = distance % (2 * room)
  return at < room ? at : 2 * room - at
}

const pen = document.createElement('canvas').getContext('2d')
function digitsSize(el) {
  const style = getComputedStyle(el)
  pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  return { w: pen.measureText(el.textContent).width, h: parseFloat(style.fontSize) * .76 }
}

/** Places name, life total and small field of every tile for this moment. The areas to tap for life don't move. */
function place(seconds = clock) {
  const middle = $('#middle'), radius = middle.offsetWidth / 2, duel = count === 2
  for (const el of document.querySelectorAll('#table .seat')) {
    const i = Number(el.dataset.i), face = $('.face', el), W = face.offsetWidth, H = face.offsetHeight
    const x = (seconds + i * 397) * PACE, y = (seconds + i * 211) * PACE / GOLDEN
    const [name, field, life] = ['.name', '.field', '.life'].map(part => $(part, el))
    const marks = !!$('.marks span', el), has = side => el.classList.contains(`strip-${side}`)
    const corner = side => has(side) ? radius + 4 : 10, edge = side => has(side) && !LOOKS.amoled ? 28 : 8

    // Name and field keep to their edge and move along it.
    const along = (part, left, right) => { const room = W - part.offsetWidth - left - right; return sway(x, room) - room / 2 + (left - right) / 2 }
    const under = has('top') ? duel || el.matches('.bottom') ? radius - 22 : 0 : 0       // the big button lies over the name's edge
    // Scry and mana stand in a top corner, so the name keeps to the room between them and the other corner.
    const taken = side => Math.max(corner(side), ...[...el.querySelectorAll('.bonus.on')].filter(b => (b.offsetLeft + b.offsetWidth / 2 < W / 2) === (side === 'left')).map(b => (side === 'left' ? b.offsetLeft + b.offsetWidth : W - b.offsetLeft) + 6))
    name.style.translate = `${along(name, taken('left'), taken('right'))}px ${under}px`
    field.style.translate = `${marks ? (LOOKS.amoled ? sway(x, 6) - 3 : 0) : along(field, edge('left'), edge('right'))}px 0`

    // The life total gets everything between them. The signs at the sides, where there are any, stay clear.
    const sign = side => LOOKS.amoled ? 0 : (has(side) ? Math.max(W * .09, 34) : W * .09) + 22
    // Counters stand beside the small field if each side has room for a counter and the strip's margin, otherwise above it.
    const above = el.matches('.left, .right') && W - field.offsetWidth < 2 * (40 + 10) + 14
    el.classList.toggle('marks-above', above)
    const bonus = Math.max(0, ...[...el.querySelectorAll('.bonus.on')].map(b => b.offsetTop + b.offsetHeight + 4))
    const top = Math.max((has('top') ? (slimTable() ? slimPush() : 22) + under : 0) + 42, bonus), bottom = marks && above ? 60 + Math.max(...[...el.querySelectorAll('.marks')].map(m => m.offsetHeight)) : field.offsetHeight + 12
    life.style.setProperty('--fit', `${(H - top - bottom) / .76}px`)
    const size = digitsSize(life), [left, right] = ['left', 'right'].map(side => Math.max(LOOKS.amoled ? corner(side) : 10, sign(side)))
    const lx = left + sway(x * 1.13, W - left - right - size.w), ly = top + sway(y, H - top - bottom - size.h)
    life.style.translate = `${lx}px ${ly}px`

    // Without fixed signs, the sum of quick taps stands beside the number, on the side with more room.
    for (const span of el.querySelectorAll('.half span')) {
      const beside = LOOKS.amoled && span.classList.contains('delta'), start = span.parentElement.classList.contains('plus') ? W / 2 : 0
      const at = lx + size.w / 2 < W / 2 ? lx + size.w + 12 : lx - 12 - span.offsetWidth
      span.style.cssText = beside ? `left:${at - start}px; right:auto; top:${ly + size.h / 2}px` : ''
    }
    $('.stone', el).style.translate = LOOKS.amoled ? `${sway(x, 16) - 8}px ${sway(y, 8) - 4}px` : ''
  }
  // The words on the big button wander inside it; the button itself stays where fingers expect it.
  placeDirection()
  $('#middle .label').style.translate = LOOKS.amoled ? `${sway(seconds * PACE, 36) - 18}px ${sway(seconds * PACE / GOLDEN, 36) - 18}px` : ''
}

function afterShow() {
  if (slimTable()) slimDraw()
  const middle = $('#middle').getBoundingClientRect(), mx = middle.x + middle.width / 2, my = middle.y + middle.height / 2
  for (const s of seats) {
    const el = $(`.seat[data-i="${s.i}"]`), r = el.getBoundingClientRect()
    el.classList.toggle('turn', active !== null && sideOf(active) === sideOf(s.i))
    el.style.setProperty('--lx', `${(mx - r.x) / r.width * 100}%`); el.style.setProperty('--ly', `${(my - r.y) / r.height * 100}%`)
    const worst = warnings(s)[0], state = `${worst?.kind} ${worst?.danger} ${!!s.out}`
    if (el.dataset.state && el.dataset.state !== state) lightUp(el, 'fresh')
    el.dataset.state = state
    worst ? el.style.setProperty('--glyph', { life: 'var(--redtext)', poison: 'var(--green)', commander: 'var(--yellow)' }[worst.kind]) : el.style.removeProperty('--glyph')
    $('.field', el).classList.toggle('nothing', !s.poison && !s.damage.flat().some(Boolean))
  }
  pointTurnMark([...document.querySelectorAll('#table .seat.turn')], { x: mx, y: my })
  place()
}

/** The direction arrow points the way the turns go. Round button: it sits on a ring round the button, on the side where the first and second
 *  player are. Slim button: it sits on the boundary between the first and the second player and points from one across to the other. Either
 *  way it takes the nearest spot where it covers no name, number or button. */
function placeDirection() {
  const middle = $('#middle').getBoundingClientRect(), mx = middle.x + middle.width / 2, my = middle.y + middle.height / 2, radius = middle.width / 2
  const arrow = $('.dir'), shown = ordering() && count > 2 && !teams
  arrow.hidden = !shown
  if (!shown) return
  const table = $('#table').getBoundingClientRect(), dir = setup.dir ?? 1, slim = $('#table').classList.contains('slim')
  const centre = i => { const r = $(`.seat[data-i="${i}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }
  const second = (setup.first + dir + count) % count, [a, b] = [centre(setup.first), centre(second)]
  const toward = Math.atan2((a.x + b.x) / 2 - mx, my - (a.y + b.y) / 2)          // clockwise from straight up
  const size = arrow.offsetWidth
  const things = [...document.querySelectorAll('#table .name, #table .field, #table .bonus.on, #table .marks span, #table .half span, #strip button' + (slim ? '' : ':not(#middle)'))]
    .map(el => el.getBoundingClientRect()).filter(r => r.width)
  for (const life of document.querySelectorAll('#table .life')) { const range = document.createRange(); range.selectNodeContents(life); things.push(range.getBoundingClientRect()) }
  // The spots to try, best first: `turn` is how the arrow is turned, `extra` what the spot costs for being far from where it should be.
  const spots = []
  if (slim) {
    const [ra, rb] = [setup.first, second].map(i => $(`.seat[data-i="${i}"]`).getBoundingClientRect())
    const stacked = Math.min(ra.right, rb.right) > Math.max(ra.left, rb.left)    // one above the other: they meet along a horizontal line
    const [from, to] = stacked ? [Math.max(ra.left, rb.left), Math.min(ra.right, rb.right)] : [Math.max(ra.top, rb.top), Math.min(ra.bottom, rb.bottom)]
    const line = stacked ? (Math.min(ra.bottom, rb.bottom) + Math.max(ra.top, rb.top)) / 2 : (Math.min(ra.right, rb.right) + Math.max(ra.left, rb.left)) / 2
    const turn = stacked ? (rb.y > ra.y ? Math.PI / 2 : -Math.PI / 2) : (rb.x > ra.x ? 0 : Math.PI)
    for (const off of [0, 20, -20, 40, -40]) for (let at = from; at <= to; at += 6)                 // along the boundary, and a little to either side of it
      spots.push({ x: stacked ? at : line + off, y: stacked ? line + off : at, turn, extra: Math.abs(at - (from + to) / 2) / 8 + Math.abs(off) * 2 })
  } else for (const [ring, extra] of [0, 30, 60, 90, 120].entries()) for (let step = 0; step < 30; step++) {
    const angle = toward + (step % 2 ? -1 : 1) * Math.ceil(step / 2) * Math.PI / 15, rim = radius + size / 2 + 6 + extra
    spots.push({ x: mx + rim * Math.sin(angle), y: my - rim * Math.cos(angle), turn: dir === 1 ? angle : angle + Math.PI, extra: ring * 30 + Math.ceil(step / 2) * 2 })
  }
  let best = null
  for (const spot of spots) {
    if (spot.x < size / 2 || spot.x > innerWidth - size / 2 || spot.y < size / 2 || spot.y > innerHeight - size / 2) continue
    const covers = things.reduce((sum, r) => sum + Math.max(0, size / 2 + 2 - Math.hypot(spot.x - Math.min(r.right, Math.max(r.left, spot.x)), spot.y - Math.min(r.bottom, Math.max(r.top, spot.y)))), 0)
    const cost = covers * 100 + spot.extra
    if (!best || cost < best.cost) best = { ...spot, cost }
  }
  arrow.style.left = `${best.x - table.x}px`; arrow.style.top = `${best.y - table.y}px`
  arrow.firstElementChild.style.transform = `rotate(${best.turn}rad)`            // the arrow itself points right
  arrow.setAttribute('aria-label', `Turns go ${dir === 1 ? 'clockwise' : 'counter-clockwise'}. ${seats[second].name} is second. Tap to go the other way round.`)
}

/** In AMOLED mode the symbols beside the big button are hidden: the first tap on one only brings them back, and so does ending a turn. */
function unfolds(button) {
  const strip = $('#strip'), folded = LOOKS.amoled && !strip.classList.contains('awake')
  if (LOOKS.amoled) lightUp(strip, 'awake')
  return folded && button.id !== 'middle'
}

$('#table').addEventListener('pointerdown', event => { const seat = event.target.closest('.seat'); if (seat && LOOKS.amoled) lightUp(seat, 'awake') })
const move = seconds => { if (LOOKS.amoled && !presses.size) { clock += seconds; place() } }
setInterval(() => move(2), 2000)
setInterval(() => { if (LOOKS.fast) move(2) }, 33)
addEventListener('looks', () => show())
addEventListener('resize', () => show())
