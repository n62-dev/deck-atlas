// The home-look mockup's page: one section per question, each option a row of phone frames (home-frame.html with its options in the address).
const SETTLE = [[0, 0], [0.0098, 5], [0.0388, 10], [0.086, 15], [0.1494, 20], [0.2267, 25], [0.3148, 30], [0.4105, 35], [0.51, 40], [0.6095, 45], [0.7052, 50], [0.7933, 55], [0.8706, 60], [0.934, 65], [0.9812, 70], [1.0102, 75], [1.02, 80], [1.0171, 85], [1.01, 90], [1.0029, 95], [1, 100]]

// A frame: its options, a caption, and what its button replays (demo); land = sideways, closeup = only the device, 1.6 times as big.
const f = (query, caption, extra = {}) => ({ query, caption, ...extra })
const socketRow = s => [
  f(`socket=${s}&demo=choose`, 'At rest. ▶ chooses a game and goes back.', { demo: true }),
  f(`socket=${s}&moment=away&demo=fly`, 'Atlas flying home from the way back, stopped half way. ▶ flies it out and back.', { demo: true }),
  f(`socket=${s}&view=choosing&moment=between&lights=4`, 'Choosing: the portals have gone in, the type orbs not yet out.'),
  f(`socket=${s}&view=choosing&lights=4`, 'Choosing: the type orbs sit where the portals stood.'),
  f(`socket=${s}&view=area&moment=flying&demo=wayin`, 'An area: the way back’s orb flying in, stopped. ▶ replays it.', { demo: true }),
  f(`socket=${s}&view=choosing&lights=4`, 'Sideways, choosing: the portals stood at ±100°, the type orbs stand at ±120° (pitfall 4).', { land: true }),
]
const bgRow = b => [
  f(`bg=${b}&bgmove=1`, 'Moving (see “Background speed” above).'),
  f(`bg=${b}&still=1`, 'Reduce motion: still.'),
  f(`bg=${b}&black=1&bgmove=1`, 'Burn-in protection: black, dimmer, still.'),
  f(`bg=${b}&view=choosing&lights=4&bgmove=1`, 'Choosing a game.'),
]
const ringRow = r => [
  f(`ring=${r}&closeup=1`, 'At rest (close-up, 1.6 times as big).', { closeup: true }),
  f(`ring=${r}&closeup=1&view=choosing&lights=4`, '4 players.', { closeup: true }),
  f(`ring=${r}&closeup=1&view=choosing&lights=2hg`, 'Two-Headed Giant (lights all blue).', { closeup: true }),
  f(`ring=${r}&closeup=1&view=choosing&lights=6`, '6 players.', { closeup: true }),
  f(`ring=${r}&view=choosing&lights=2hg`, 'Two-Headed Giant, the whole screen.'),
]
const easeRow = e => [
  f(`ease=${e}&demo=choose&lights=4`, '▶ portals pull in, type orbs come out, back.', { demo: true }),
  f(`ease=${e}&demo=fly`, '▶ Atlas flies to the way back and home.', { demo: true }),
]

const SECTIONS = [
  {
    title: '1. Sockets (S)',
    text: 'When an orb leaves its place, its beam runs on to the middle of the place and ends in a small filled grey circle (the beam’s grey, #5b6069) that the orb sits in. Under the orb at rest; it shows while the orb is away. In every frame a tap on the core chooses a game, a tap on a portal lets it fly.',
    rows: [
      { id: 'S0', text: 'Today: a 12 px grey stub, faded out while choosing; an empty place shows nothing.', frames: socketRow('') },
      { id: 'S1', text: 'Beam to the middle and a 10 px socket. The smallest change.', frames: socketRow('S1') },
      { id: 'S2', text: 'Beam to the middle and a 20 px socket: reads as a holder from further away, still well inside the 72 px orb (and its 0.92 press).', frames: socketRow('S2') },
      { id: 'S3', text: 'S1 and a thin outline of the place (62 px, the groove’s grey): an empty place shows its size; hidden while the orb sits there.', frames: socketRow('S3') },
    ],
  },
  {
    title: '2. Background (B)',
    text: 'Home only, never the table. Dark grey (#121418) with faint blue lines; CSS only, and only transform and opacity move, which the phone’s compositor does without redrawing the page (little battery). Still with Reduce motion and with burn-in protection. At real speed the movement is hard to see in a few seconds: use “Background speed” above.',
    rows: [
      { id: 'B0', text: 'Today: near black (#08090c), no lines.', frames: [f('', 'Today.')] },
      { id: 'B1', text: 'Lines flowing away from the orbs: five circles grow out of the device and fade, one every 16 s. Under the names they are too faint to hurt reading.', frames: bgRow('B1') },
      { id: 'B2', text: 'Lines along the screen’s edges: a still line and inside it a dashed one running round clockwise (one dash in 14 s). On phones with very round corners the ends stop short of the curve.', frames: bgRow('B2') },
      { id: 'B3', text: 'Orbits (my own): three large dashed circles round the device like its own rings, turning once in 5, 7 and 9 minutes, the middle one the other way.', frames: bgRow('B3') },
      { id: 'B4', text: 'Atlas grid (my own): a faint tilted map grid drifting to the upper right (one square in 40 s), fading out round the device.', frames: bgRow('B4') },
    ],
  },
  {
    title: '3. The title “Deck Atlas” (F)',
    text: 'Open Font Licence fonts only, as files in mockups/fonts/ with their licence texts; one weight each, Latin, 11 to 22 KB. None of them is or imitates a Wizards font (Beleren, Plantin, Matrix, Goudy Medieval) or the Magic logo. Only the title changes.',
    specimen: true,
    compact: true,
    rows: [
      { id: 'F0', text: 'Today: the phone’s system font, bold, 22 px.', frames: [f('', 'Today.')] },
      { id: 'F1', text: 'Cinzel Bold, 26 px: carved Roman capitals, the classic fantasy title; small letters are small capitals.', frames: [f('font=F1', 'Cinzel.')] },
      { id: 'F2', text: 'Uncial Antiqua, 27 px: medieval uncial. Pitfall: of the six the nearest to the feel of early Magic card names (Goudy Medieval); leave it out if that worries you.', frames: [f('font=F2', 'Uncial Antiqua.')] },
      { id: 'F3', text: 'Almendra Bold, 29 px: a calligraphic book face, like a fantasy novel’s cover.', frames: [f('font=F3', 'Almendra.')] },
      { id: 'F4', text: 'Philosopher Bold, 28 px: a sans serif with gently flared strokes, a little mystic, very readable.', frames: [f('font=F4', 'Philosopher.')] },
      { id: 'F5', text: 'Exo 2 SemiBold, 27 px: a technical sans serif that matches the device’s machined rings.', frames: [f('font=F5', 'Exo 2.')] },
      { id: 'F6', text: 'Josefin Sans SemiBold, 25 px, spaced capitals: an elegant geometric sans serif, like an old atlas’s title page.', frames: [f('font=F6', 'Josefin Sans.')] },
    ],
  },
  {
    title: '4. The device’s outer ring (R), with the seat lights',
    text: 'One more detail on the ring, whitish, turning with the rings. Each with the seat lights of 4 players, Two-Headed Giant and 6 players. A light (30 px, with a 6 px dark rim) reaches in to 100 % − 3000 / d of the device’s radius: 87.5 % on this phone (device d = 240 px), 83 % at 360 px wide (d = 180), 80 % at the smallest device (d = 150, Chrome’s zoom). Whatever lies further out meets the lights.',
    rows: [
      { id: 'R0', text: 'Today: the dark groove (80 %) and the three arcs (71 %).', frames: ringRow('') },
      { id: 'R1', text: 'A dial on the rim: 60 short ticks from 89 to 96 %. Collides: the lights cut ticks in half.', frames: ringRow('R1') },
      { id: 'R2', text: 'A whitish groove on the rim at 91 %. Collides: the lights sit on the line like beads, and it runs into every light’s dark rim.', frames: ringRow('R2') },
      { id: 'R3', text: 'Fine ticks inside the dark groove, 75 to 78 %. Clear of the lights on every phone and at every zoom.', frames: ringRow('R3') },
      { id: 'R4', text: 'A whitish groove just outside the dark one, at 84.5 %. Clear here and wherever the device is 194 px or more; touches the lights by about 1 px on 360 px wide phones (d = 180) and more with Chrome’s zoom.', frames: ringRow('R4') },
    ],
  },
  {
    title: '5. Two-Headed Giant’s seat lights: all blue (decided)',
    text: 'Both teams’ lights blue, as in every frame above. The team is still clear from where the lights stand (two on each long side). With all blue a Two-Headed Giant’s lights look like a 4-player game’s, which have the same places.',
    rows: [
      { id: '', text: 'Today (the left team grey) and decided (all blue).', frames: [f('view=choosing&lights=2hg&grey=1', 'Today: grey and blue.'), f('view=choosing&lights=2hg', 'Decided: all blue.')] },
    ],
  },
  {
    title: '6. Layout (L)',
    text: 'Decided: Settings at the top, Atlas and Chronicle at the bottom, closer to the thumb. The flights and the way back follow the portals wherever they stand.',
    rows: [
      { id: 'L0', text: 'Today: Atlas at the top, Settings right, Chronicle left.', frames: [f('layout=L0', 'Today.'), f('layout=L0', 'Sideways.', { land: true })] },
      { id: 'L1', text: 'Settings at the top, Atlas left, Chronicle right: the same order as the way back’s fan (Atlas, Battlefield, Chronicle, Settings from the left).', frames: [f('layout=L1', 'At rest.'), f('layout=L1', 'Sideways.', { land: true })] },
      { id: 'L2', text: 'Settings at the top, Chronicle left, Atlas right: Atlas under a right thumb.', frames: [f('layout=L2', 'At rest.'), f('layout=L2', 'Sideways.', { land: true })] },
    ],
  },
]

const EASES = [
  { id: 'E1', text: 'Today: the spring cubic-bezier(0.3, 1.5, 0.5, 1), full speed at once and 8 % past the end half way; a flying orb uses flight.ts’s own cubic-bezier(.35, .1, .25, 1).', points: bezier(0.3, 1.5, 0.5, 1) },
  { id: 'E2', text: 'Raised cosine (1 − cos πt) / 2 as cubic-bezier(0.37, 0, 0.63, 1): starts and ends at rest, no overshoot. Everything, flights too.', points: bezier(0.37, 0, 0.63, 1), exact: true },
  { id: 'E3', text: 'Raised cosine with a tiny settle: up to 102 % in 80 % of the time on a raised cosine, then back to 100 % on half a cosine; as CSS linear() with 21 points (at most 0.25 % off).', points: SETTLE.map(([y, x]) => [x / 100, y]) },
]

function bezier(x1, y1, x2, y2) {
  return Array.from({ length: 61 }, (_, i) => {
    const t = i / 60, u = 1 - t
    return [3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3, 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3]
  })
}
function plot(points, exact) {
  const path = pts => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${(10 + x * 280).toFixed(1)} ${(150 - y * 120).toFixed(1)}`).join('')
  const cosine = Array.from({ length: 61 }, (_, i) => [i / 60, (1 - Math.cos((Math.PI * i) / 60)) / 2])
  return `<svg class="curve" viewBox="0 0 300 170"><path d="M10 30H290M10 150H290" stroke="#3a3e45" stroke-width="1"/><text x="292" y="26" fill="#a3a8b0" font-size="11" text-anchor="end">end</text>${exact ? `<path d="${path(cosine)}" stroke="#e3b45c" stroke-dasharray="3 4"/>` : ''}<path d="${path(points)}" stroke="#7fd0f0"/></svg>`
}

const zoom = () => getComputedStyle(document.documentElement).getPropertyValue('--zoom')
const speed = () => document.querySelector('#speed').value
const src = query => `home-frame.html?${query}${query.includes('bgmove') ? `&speed=${speed()}` : ''}`
function figure({ query, caption, demo, land, closeup }) {
  const [w, h] = land ? [915, 412] : [412, 915]
  return `<figure class="${land ? 'land' : ''}"><div class="phone${closeup ? ' closeup' : ''}"><iframe width="${w}" height="${h}" src="${src(query)}" title="${caption.replace(/<[^>]+>/g, '')}"></iframe></div><figcaption>${caption}</figcaption>${demo ? '<button class="replay">▶ Replay</button>' : ''}</figure>`
}
function row({ id, text, frames }, all = false) {
  return `<div class="row"><header>${id ? `<b>${id}</b>` : ''}<span>${text}</span>${all ? '<button class="replay-all">▶ Replay all</button>' : ''}</header><div class="frames">${frames.map(figure).join('')}</div></div>`
}

/** Options of one frame each, side by side, the id and its line under each frame. */
function compact(rows) {
  return `<div class="frames">${rows.map(({ id, text, frames }) => figure({ ...frames[0], caption: `<b class="id">${id}</b> ${text}` })).join('')}</div>`
}

const FONTS = [['F1', 'Cinzel', 700], ['F2', 'Uncial Antiqua', 400], ['F3', 'Almendra', 700], ['F4', 'Philosopher', 700], ['F5', 'Exo 2', 600], ['F6', 'Josefin Sans', 600]]
const specimen = `<div class="specimen">${FONTS.map(([id, family, weight]) => `<div><span style="font-family:'${family}';font-weight:${weight}${id === 'F6' ? ';letter-spacing:.14em;text-transform:uppercase;font-size:34px;white-space:nowrap' : ''}">Deck Atlas</span><small>${id} · ${family} · OFL</small></div>`).join('')}</div>`

document.querySelector('#sections').innerHTML =
  SECTIONS.map(s => `<h2>${s.title}</h2><p>${s.text}</p>${s.specimen ? specimen : ''}${s.compact ? compact(s.rows) : s.rows.map(r => row(r)).join('')}`).join('') +
  `<h2>7. Easing (E)</h2><p>The same moves with the same durations as today (orbs 0.5 s, the device 0.55 s, a flying orb 0.62 s); only the curve changes (in E1 to E3 every use of --spring). Blue: the curve, from start (bottom) to end (top line); dashed: the exact raised cosine.</p>
   <div class="columns">${EASES.map(e => `<section>${plot(e.points, e.exact)}${row({ id: e.id, text: '', frames: easeRow(e.id) })}<p style="max-width:${Math.max(160, 412 * zoom())}px;font-size:13px">${e.text}</p></section>`).join('')}</div>
   <p><button class="replay-all" data-all="choose">▶ All three: choosing</button> <button class="replay-all" data-all="fly">▶ All three: flying</button></p>
   <p>E3, exactly: <code>linear(${SETTLE.map(([y, x]) => `${y} ${x}%`).join(', ')})</code></p>`

// Replays: the frame's own button, or every frame in its row (or, in the easing section, the same move in all three).
const replay = frames => frames.forEach(frame => frame.contentWindow.postMessage({ replay: true, slow: document.querySelector('#slow').checked ? 4 : 1 }, '*'))
document.addEventListener('click', event => {
  const button = event.target.closest('button')
  if (!button) return
  if (button.classList.contains('replay')) replay([button.closest('figure').querySelector('iframe')])
  else if (button.dataset.all) replay([...document.querySelectorAll(`iframe[src*="demo=${button.dataset.all}"][src*="ease="]`)])
  else if (button.classList.contains('replay-all')) replay([...button.closest('.row').querySelectorAll('iframe')])
})
document.querySelector('#zoom').addEventListener('change', event => document.documentElement.style.setProperty('--zoom', event.target.value))
document.querySelector('#speed').addEventListener('change', () => document.querySelectorAll('iframe[src*="bgmove"]').forEach(frame => (frame.src = src(new URL(frame.src).search.slice(1).replace(/&speed=[^&]*/, '')))))
