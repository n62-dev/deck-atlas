// Halo mockup: the turn's light on the 5- and 6-player tables, today's and three ways to make it even. Plain script, so that the page opens
// from file://. The boxes were measured in the app (mobile Chromium, Pixel 5 at 393x727 and a small phone at 360x640): the table (5px inside
// the screen), the big button (the slim bar for 5 and 6, round for 4), the four orbs and the tiles, in turn order, each with the side its
// player sits on.
const GEO = {"393":{"4":{"w":383,"h":717,"button":[125,292,132,132],"round":"50%","orbs":[[170,241],[74,337],[266,337],[170,433]],"seats":[[0,0,189,356,"left"],[194,0,189,356,"right"],[194,361,189,356,"right"],[0,361,189,356,"left"]]},"5":{"w":383,"h":717,"button":[165,230,53,258],"round":"18.4867px","orbs":[[113,216],[226,216],[113,457],[226,457]],"seats":[[0,0,189,236,"left"],[194,0,189,236,"right"],[194,241,189,236,"right"],[0,481,383,236,"bottom"],[0,241,189,236,"left"]]},"6":{"w":383,"h":717,"button":[165,230,53,258],"round":"18.4867px","orbs":[[113,216],[226,216],[113,457],[226,457]],"seats":[[0,0,189,236,"left"],[194,0,189,236,"right"],[194,241,189,236,"right"],[194,481,189,236,"right"],[0,481,189,236,"left"],[0,241,189,236,"left"]]}},"360":{"4":{"w":350,"h":630,"button":[116,256,118,118],"round":"50%","orbs":[[153,204],[64,293],[242,293],[153,382]],"seats":[[0,0,173,313,"left"],[178,0,173,313,"right"],[178,318,173,313,"right"],[0,318,173,313,"left"]]},"5":{"w":350,"h":630,"button":[151,201,47,229],"round":"16.5581px","orbs":[[100,187],[206,187],[100,399],[206,399]],"seats":[[0,0,173,207,"left"],[178,0,173,207,"right"],[178,212,173,207,"right"],[0,423,350,207,"bottom"],[0,212,173,207,"left"]]},"6":{"w":350,"h":630,"button":[151,201,47,229],"round":"16.5581px","orbs":[[100,187],[206,187],[100,399],[206,399]],"seats":[[0,0,173,207,"left"],[178,0,173,207,"right"],[178,212,173,207,"right"],[178,423,173,207,"right"],[0,423,173,207,"left"],[0,212,173,207,"left"]]}}}

const OPTIONS = [
  {
    id: 'same', name: 'Same light per tile', recommended: true,
    note: `The light starts on the tile itself, at its point nearest the button: the inner corner for the four corner seats, the middle of the
      inner edge for the two middle seats and for the wide bottom seat with 5. It spreads to the tile's far corner, as it does today. So every
      seat gets the light a seat gets with 4 players, and it still comes from the button's side. Measured on these tables, every tile gets the
      same amount of glow within 6 %, and as much as a 4-player tile.`,
    build: `Small. In aim() (Table.svelte), with 5 or 6 players, put --lx/--ly on the tile's point nearest the button's middle instead of on
      the middle itself (keep each between 0 and 100 %). table.css stays as it is; 2 to 4 players get exactly today's numbers. If teams ever
      play at 5 or 6, leave out the doubling (--halo:2) there, as each teammate gets a full light of their own.`,
  },
  {
    id: 'now', name: 'Now',
    note: `Today's light comes from the middle of the bar. The two tiles of the middle row lie right against it and get its bright core along
      their whole inner edge. Every other tile is about 120 px from that middle: its brightest spot is half as bright, and it gets about 40 %
      less glow in all, stretched thin into its corner. That includes the wide bottom tile with 5 players, although it faces the bar with a
      long side: it lies below the bar's end, not beside its middle.`,
    build: `Nothing: this is the app today.`,
  },
  {
    id: 'even', name: 'Even glow on the tile',
    note: `A soft blue rim inside the tile's edge and a faint blue wash over it, the same on every seat wherever it is. Perfectly even and
      calm, but the light no longer comes from the button, so the bar and the tile whose turn it is don't look connected any more. And the
      rim looks much like the low-life warning, which is also a glow from the edge inwards, in red or yellow.`,
    build: `Small. Two lines in table.css for 5 and 6 players (an inner shadow and a background instead of the gradient); no script. The
      warning glow would need a second look, so that the two don't blur into each other on a player at low life.`,
  },
  {
    id: 'pool', name: 'One pool round the button',
    note: `One circle of light of a fixed size (half the table's height) round the bar's middle; the tile whose turn it is shows only the part
      that falls on it. It reads as one lamp in the middle of the table, which is true to life, but that is the very thing that looks wrong:
      the middle seats get a big bright pool and the corner seats a slice, even more unequal than today. "Light every tile" shows the circle.`,
    build: `Small. Two lines in table.css for 5 and 6 players: the gradient gets a fixed size in px, set from the table's height.`,
  },
]

const state = { turn: 0, every: false, size: '393', playing: null }

/** The tables' scale: two tables side by side, as big as the page allows, at most a little over half size. */
function scale() {
  const room = Math.min(document.documentElement.clientWidth - 92, 900)
  return Math.max(0.28, Math.min(0.56, room / 2 / (GEO[state.size][5].w + 10)))
}

/** One table, drawn in real px and scaled down, with the given option's light. */
function drawTable(option, count) {
  const geo = GEO[state.size][count]
  const s = scale()
  const [bx, by, bw, bh] = geo.button
  const [mx, my] = [bx + bw / 2, by + bh / 2]
  const screen = document.createElement('div')
  screen.className = 'screen'
  screen.style.width = `${(geo.w + 10) * s}px`
  screen.style.height = `${(geo.h + 10) * s}px`
  const table = document.createElement('div')
  table.className = `table ${option}`
  table.dataset.count = String(count)
  Object.assign(table.style, { width: `${geo.w}px`, height: `${geo.h}px`, transform: `scale(${s}) translate(5px, 5px)` })
  table.style.setProperty('--pool', `${geo.h / 2}px`)
  geo.seats.forEach(([x, y, w, h, side], index) => {
    const seat = document.createElement('div')
    seat.className = `seat ${side}`
    Object.assign(seat.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` })
    // As aim() does today: the button's middle, in % of the tile.
    seat.style.setProperty('--lx', `${((mx - x) / w) * 100}%`)
    seat.style.setProperty('--ly', `${((my - y) / h) * 100}%`)
    // Same light per tile: the tile's own point nearest the button's middle.
    const clamp = value => Math.min(100, Math.max(0, value))
    seat.style.setProperty('--px', `${clamp(((mx - x) / w) * 100)}%`)
    seat.style.setProperty('--py', `${clamp(((my - y) / h) * 100)}%`)
    seat.innerHTML = `<div class="light"></div><div class="face"><span>Player ${index + 1}</span><b>40</b></div>`
    seat.addEventListener('click', () => { stop(); state.every = false; state.turn = index; update() })
    table.append(seat)
  })
  const bar = document.createElement('div')
  bar.className = 'strip-bar'
  Object.assign(bar.style, { left: `${bx}px`, top: `${by}px`, width: `${bw}px`, height: `${bh}px`, borderRadius: geo.round })
  table.append(bar)
  for (const [x, y] of geo.orbs) {
    const orb = document.createElement('div')
    orb.className = 'orb'
    Object.assign(orb.style, { left: `${x}px`, top: `${y}px` })
    table.append(orb)
  }
  screen.append(table)
  const figure = document.createElement('figure')
  figure.innerHTML = `<figcaption>${count} players</figcaption>`
  figure.append(screen)
  return figure
}

function draw() {
  drawnAt = scale()
  const main = document.getElementById('options')
  main.replaceChildren()
  for (const option of OPTIONS) {
    const section = document.createElement('section')
    section.className = `option${option.recommended ? ' recommended' : ''}`
    section.innerHTML = `<div class="text"><h2>${option.name}${option.recommended ? '<small>recommended</small>' : ''}</h2>
      <p>${option.note}</p><p class="build"><b>Building it:</b> ${option.build}</p></div>`
    const pair = document.createElement('div')
    pair.className = 'pair'
    pair.append(drawTable(option.id, 5), drawTable(option.id, 6))
    if (option.id === 'now') pair.append(drawTable('now', 4))
    section.append(pair)
    main.append(section)
  }
  document.querySelectorAll('.option .pair figure:nth-child(3) figcaption').forEach(caption => { caption.textContent = '4 players, for comparison' })
  update()
}

/** Lights the tile whose turn it is on every table (a 4-player table counts round its own 4), or every tile; the tables stay, so the light fades as in the app. */
function update() {
  document.querySelectorAll('.table').forEach(table => {
    const count = Number(table.dataset.count)
    table.classList.toggle('every', state.every)
    table.querySelectorAll('.seat').forEach((seat, index) => seat.classList.toggle('turn', !state.every && state.turn % count === index))
  })
  drawBar()
}

function stop() {
  clearInterval(state.playing)
  state.playing = null
}

function drawBar() {
  const bar = document.getElementById('bar')
  const button = (label, pressed, onclick) => {
    const element = document.createElement('button')
    element.textContent = label
    if (pressed !== null) element.setAttribute('aria-pressed', String(pressed))
    element.addEventListener('click', onclick)
    return element
  }
  const group = (label, ...items) => {
    const element = document.createElement('div')
    element.className = 'group'
    element.innerHTML = `<span class="label">${label}</span>`
    element.append(...items)
    return element
  }
  bar.replaceChildren(
    group('Turn',
      button('◀ Back', null, () => { stop(); state.every = false; state.turn = (state.turn + 59) % 60; update() }),
      button('Next ▶', null, () => { stop(); state.every = false; state.turn = (state.turn + 1) % 60; update() }),
      button(state.playing ? 'Stop' : 'Go round', state.playing !== null, () => {
        if (state.playing) { stop(); update(); return }
        state.every = false
        // 60 turns: round 4, 5 and 6 players alike.
        state.playing = setInterval(() => { state.turn = (state.turn + 1) % 60; update() }, 1600)
        update()
      }),
      button('Light every tile', state.every, () => { stop(); state.every = !state.every; update() })),
    group('Phone',
      button('Pixel 5, 393 × 727', state.size === '393', () => { state.size = '393'; draw() }),
      button('Small, 360 × 640', state.size === '360', () => { state.size = '360'; draw() })),
  )
}

// Drawn again only when the tables' scale changes (a taller window, as for a full-page screenshot, changes nothing).
let drawnAt = 0
addEventListener('resize', () => { if (scale() !== drawnAt) draw() })
draw()
