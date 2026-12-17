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
// B5 (et-25): in place, with Norman's picks S2, F4, R4 + R1 (few, thicker ticks), L2 and E3.
const PICKS = 'socket=S2&font=F4&ring=R41&layout=L2&ease=E3'
const flowRow = b => [
  f(`bg=${b}&${PICKS}&bgmove=1&demo=choose`, 'Moving. ▶ chooses a game and goes back: the lines follow the orbs.', { demo: true }),
  f(`bg=${b}&${PICKS}&still=1`, 'Reduce motion: still, a little dimmer.'),
  f(`bg=${b}&${PICKS}&black=1&bgmove=1`, 'Burn-in protection: black, very dim (a quarter), paused.'),
  f(`bg=${b}&${PICKS}&view=choosing&lights=4&bgmove=1`, 'Choosing a game: the lines run to the type orbs and the core.'),
  f(`bg=${b}&${PICKS}&bgmove=1`, 'Sideways.', { land: true }),
  f(`bg=${b}&${PICKS}&view=choosing&lights=4&bgmove=1`, 'Sideways, choosing (the type orbs at ±120°, pitfall 4).', { land: true }),
]
const pipeRow = b => flowRow(b).map((frame, i) => ({ ...frame, caption: [
  'Moving. ▶ chooses a game and goes back: the pipes stay; the type orbs land on their sockets.',
  'Reduce motion: still, a little dimmer.',
  'Burn-in protection: black, very dim (a quarter), paused.',
  'Choosing a game: the pipes feed the type orbs’ places.',
  'Sideways.',
  'Sideways, choosing: the pipes feed the sockets the portals left (±100°), the type orbs stand at ±120° (pitfall 4).',
][i] }))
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
    id: 'b5',
    title: '2b. Background B5: flows (et-25, after Norman’s picture)',
    text: 'Real lines, no picture: one SVG of paths over the device’s disc and under the beams, lights, core and orbs. Every line starts in an orb’s (or the core’s) middle, so the opaque disc cuts it exactly at the rim: the lines touch the orbs, never just come near. Widths like a tree: a trunk of 2 to 3.6 px, medium strands of 1.4 to 1.8 px and fine ones of 0.6 to 0.9 px that split off the trunk and rejoin it (sin² curves, so they leave and return smoothly); blues from deep to bright cyan, darker and brighter side by side. The glow is only a faint halo (a 5 px wider stroke at 7 %) under the trunks, no blur. Every shape drifts on its own slow sine (periods 20 to 60 s): at real speed nothing seems to move, yet it is never the same twice. All frames: Norman’s picks S2, F4, R4 + R1 (few, thicker ticks: my reading, 12 ticks 2.2 wide), L2, E3.',
    picture: true,
    rows: [
      { id: 'B5a', text: 'Woven, the closest to the picture: bundles from orb to orb round the outside and over the device, arms from the core out to each orb (a pinwheel), and a looser loop round the outside per gap. Each bundle a trunk with two or three branches.', frames: flowRow('B5a') },
      { id: 'B5b', text: 'Engineered: circular arcs only, as ribbons of parallel rails of different widths, evenly spaced. Rails round the device through the orbs (like its rings), petals bulging out from orb to orb, and arcs that bow in until they graze the core. The arcs breathe (bulge and spacing), nothing wanders.', frames: flowRow('B5b') },
      { id: 'B5c', text: 'Minimal: one trunk from orb to orb round the outside per gap, with one fine cyan strand splitting off and rejoining. Nothing else.', frames: flowRow('B5c') },
    ],
    after: `<h3>Cost (Chromium, CPU slowed × 4, 412 × 915 at 2.75 px per px, from <code>node mockups/measure-flows.mjs</code>)</h3>
      <table class="cost"><tr><th></th><th>updates a second</th><th>script per update (mean)</th><th>main thread, ms a second</th></tr>
      <tr><td>B5a, real speed</td><td>10</td><td>3.0 ms (worst 5.1)</td><td>131</td></tr><tr><td>B5a, choosing</td><td>10</td><td>3.0 ms</td><td>164</td></tr><tr><td>B5a, × 10 (30 updates)</td><td>30</td><td>2.8 ms</td><td>213</td></tr><tr><td>B5b, real speed</td><td>10</td><td>2.5 ms (worst 3.9)</td><td>120</td></tr><tr><td>B5b, choosing</td><td>10</td><td>2.7 ms</td><td>160</td></tr><tr><td>B5b, × 10 (30 updates)</td><td>30</td><td>2.4 ms</td><td>202</td></tr><tr><td>B5c, real speed</td><td>10</td><td>0.9 ms (worst 2.1)</td><td>97</td></tr><tr><td>B5c, choosing</td><td>10</td><td>1.3 ms</td><td>198</td></tr><tr><td>B5c, × 10 (30 updates)</td><td>30</td><td>0.9 ms</td><td>145</td></tr></table>
      <p>B0 (no background, only the turning rings): 4 ms a second. The main thread’s time is script, style, layout and paint recording;
        rastering the lines happens elsewhere (on a phone the GPU) and is not in it. On a real phone without the × 4 divide by about 4.
        The page pauses when hidden (<code>visibilitychange</code>), and Reduce motion and burn-in protection draw once and stop.</p>
      <h3>How it would go into the app (et-22)</h3>
      <ol class="pitfalls">
        <li>One <code>&lt;svg class="flows"&gt;</code> in <code>.map</code>, right after the device in the markup, <code>pointer-events: none</code>,
          only on home (it leaves with home). Inside <code>.map</code> it moves and shrinks with it while choosing and with fit-map.</li>
        <li>fit-map.ts measures only the orbs’ names (<code>reach()</code>), so the layer, larger than the device, changes nothing there. Keep
          it out of anything that measures <code>.map</code>’s content; <code>overflow: hidden</code> on <code>.home</code> keeps it from widening the page.</li>
        <li>The lines start in the orbs’ middles and rely on the orbs’ opaque discs. While an orb fades or flies (pitfall 2) the line shows to
          its middle for 0.3 s; the lines follow the orbs in 0.6 s on the same curve (here a raised cosine). With more types or sideways
          (pitfalls 3 and 4) they simply go to the type orbs’ places.</li>
        <li>A small Svelte component with one <code>requestAnimationFrame</code> loop at 10 updates a second, stopped on
          <code>visibilitychange</code>, when home is left, with Reduce motion (draw once) and with burn-in protection (draw once at a quarter).
          It reads the orbs’ places from the same numbers as orbs.ts and arc.ts (<code>--a1</code>, <code>typeAngles</code>), not from the DOM.</li>
        <li>No canvas: tried first, a software canvas in Chromium kept the main thread busy (700 to 1000 ms a second at × 4) even with nothing
          stroked; SVG paths cost a fraction of that.</li>
      </ol>`,
  },
  {
    id: 'b6',
    title: '2c. Background B6: pipes feeding the sockets (et-25, round 2)',
    text: 'After Norman’s notes on B5: in the background, few lines (four), calm and still like water pipes, coming in from the screen’s edges and running into the sockets, the places where the orbs sit, like energy feeding them. Behind the device (its disc stays clean); a pipe ends in its socket under the orb, and shows there while the orb is away. They come in beside the top orb and from above the side orbs, so they never cross a name. Each pipe is three strokes drawn once (a faint 12 px casing, a 6 px deep-blue wall, a 1.4 px light core); only what flows inside moves, and in B6a, B6c and B6d without any script per frame. All frames: S2, F4, R4 + R1 (12 ticks, 2.2 wide), L2, E3.',
    rows: [
      { id: 'B6a', text: 'Curved pipes, a slow light in each: a small soft light travels each pipe toward its socket (22 px a second, a pipe in about 15 to 25 s), fades out in the socket, then a pause. Only transform and opacity, made once as keyframes: the compositor moves it, no script, no repaint.', frames: pipeRow('B6a') },
      { id: 'B6b', text: 'The same pipes, drops flowing: the core line is dotted and the dots run toward the socket (stroke-dashoffset in CSS). The most like water, but it repaints the pipes every frame (see the cost).', frames: pipeRow('B6b') },
      { id: 'B6c', text: 'Straight pipes, a band of light moving inside: four straight bars from the edges into the sockets, a soft gradient sliding along inside each (transform only, clipped by the bar). The most engineered.', frames: pipeRow('B6c') },
      { id: 'B6d', text: 'Static fallback: B6a’s pipes, nothing moves at all (every frame of the row looks the same, except dimmer with Reduce motion and burn-in protection).', frames: pipeRow('B6d') },
    ],
    after: `<h3>Cost compared with B5 (the same measurement: Chromium, CPU slowed × 4, main thread ms a second)</h3>
      <table class="cost"><tr><th></th><th>real speed</th><th>choosing</th><th>× 10</th></tr>
      <tr><td>B0, no background</td><td>1</td><td>–</td><td>–</td></tr><tr><td>B5a (for comparison)</td><td>108</td><td>175</td><td>203</td></tr><tr><td>B5b</td><td>139</td><td>150</td><td>202</td></tr><tr><td>B5c</td><td>92</td><td>113</td><td>128</td></tr><tr><td><b>B6a</b> light in each pipe</td><td>2</td><td>1</td><td>1</td></tr><tr><td><b>B6b</b> flowing drops</td><td>103</td><td>139</td><td>112</td></tr><tr><td><b>B6c</b> straight, band of light</td><td>1</td><td>2</td><td>1</td></tr><tr><td><b>B6d</b> static</td><td>1</td><td>1</td><td>2</td></tr></table>
      <p>B6a and B6c cost the main thread nothing more than no background at all: their movement is a compositor animation of one small
        element per pipe (the GPU moves a ready picture; nothing is drawn again). B6b’s dash costs about what B5 cost, because every frame
        repaints the pipes. B6d costs nothing.</p>
      <h3>How B6 would go into the app (et-22)</h3>
      <ol class="pitfalls">
        <li>One <code>&lt;div class="pipes"&gt;</code> in <code>.map</code> with <code>z-index: -1</code> (behind the device), <code>pointer-events: none</code>,
          only on home. The pipes are one SVG made once from the sockets’ places (orbs.ts and arc.ts: <code>--a1</code>) and the screen’s size,
          again only when the screen turns or resizes.</li>
        <li>Inside <code>.map</code> they shrink and move with it while choosing; they start 400 px beyond the screen’s edge so that even then they
          come from outside the screen. <code>overflow: hidden</code> on <code>.home</code> keeps them from widening the page; fit-map.ts doesn’t measure them.</li>
        <li>B6a: one <code>element.animate()</code> per light with translate keyframes along the curve, made once; paused (not removed) with
          burn-in protection, not started with Reduce motion (the lights then stand still part way along). B6c: likewise one transform
          animation per pipe (it could also be a CSS animation, which the app’s Reduce motion rule already stops).</li>
        <li>With more types or sideways while choosing (pitfalls 3 and 4) the pipes keep feeding the sockets where the portals stand, as here.</li>
      </ol>`,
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

// Norman's picture (his file, not in the repository: shown only where it lies next to this page).
const picture = `<figure class="picture"><img src="Gemini_Generated_Image_988fecf84ec5b120.jpeg" alt="Norman’s picture: bundles of cyan strands weaving from orb to orb" onerror="this.closest('figure').remove()"><figcaption>Norman’s picture, for comparison: the feel, not the lines.</figcaption></figure>`

const FONTS = [['F1', 'Cinzel', 700], ['F2', 'Uncial Antiqua', 400], ['F3', 'Almendra', 700], ['F4', 'Philosopher', 700], ['F5', 'Exo 2', 600], ['F6', 'Josefin Sans', 600]]
const specimen = `<div class="specimen">${FONTS.map(([id, family, weight]) => `<div><span style="font-family:'${family}';font-weight:${weight}${id === 'F6' ? ';letter-spacing:.14em;text-transform:uppercase;font-size:34px;white-space:nowrap' : ''}">Deck Atlas</span><small>${id} · ${family} · OFL</small></div>`).join('')}</div>`

document.querySelector('#sections').innerHTML =
  SECTIONS.map(s => `<h2${s.id ? ` id="${s.id}"` : ''}>${s.title}</h2><p>${s.text}</p>${s.picture ? picture : ''}${s.specimen ? specimen : ''}${s.compact ? compact(s.rows) : s.rows.map(r => row(r)).join('')}${s.after ?? ''}`).join('') +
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
