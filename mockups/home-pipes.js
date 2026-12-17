// B6 (et-25, round 2): home's background as a few calm pipes that come in from the screen's edges and feed the sockets (the places where
// the orbs sit), behind the device. The pipes are drawn once and never change; only what flows inside them moves, and only by transform or
// opacity (the compositor's work, no script per frame), except B6b, which moves a dash (stroke-dashoffset, repainted) for comparison.
// pipes(layer, id, { sockets, screen, speed, still, dim }): sockets are { x, y } in px from the device's middle, screen is the screen's
// box in the same px; the pipes start just outside it.

// Each pipe: the socket it feeds (0 top, 1 left, 2 right, as the portals stand), where it starts on the screen's edge (x and y as
// fractions of the screen; 0 or 1 is an edge) and, for a curved pipe, the way it comes into the socket (° from the socket: 0 right, 90
// down). They come in from the side of the top orb and from above the side orbs, so they never cross the orbs' names.
const CURVED = [[0, 0, .2, 195], [0, 1, .12, -15], [1, 0, .3, 250], [2, 1, .4, 290]]
const STRAIGHT = [[0, 0, .08], [0, 1, .05], [1, 0, .32], [2, 1, .36]]
const PIPE_VARIANTS = {
  B6a: { pipes: CURVED, flow: 'light' }, // a slow light in each pipe
  B6b: { pipes: CURVED, flow: 'dash' }, // drops flowing in each pipe
  B6c: { pipes: STRAIGHT, flow: 'water', straight: true }, // straight pipes, a soft band of light moving inside
  B6d: { pipes: CURVED, flow: 'none' }, // B6a's pipes, nothing moves (the static fallback)
}
const SPEED = 22 // px a second, at real speed

function pipes(layer, id, { sockets, screen, speed = 1, still = false, dim = 1 }) {
  const v = PIPE_VARIANTS[id]
  const moving = !still && dim === 1
  layer.style.opacity = dim
    const shapes = v.pipes.map(([socket, fx, fy, angle], n) => {
    const P = [sockets[socket].x, sockets[socket].y]
    // Start 400 px outside the edge, so the pipe comes from beyond the screen also while choosing (the device shrinks, and sideways moves left).
    const inward = [fx === 0 ? 1 : fx === 1 ? -1 : 0, fy === 0 ? 1 : fy === 1 ? -1 : 0]
    const S = [screen.left + fx * screen.width - inward[0] * 400, screen.top + fy * screen.height - inward[1] * 400]
    const len = Math.hypot(P[0] - S[0], P[1] - S[1])
    if (v.straight) return { n, S, P, len }
    // Leave the edge straight in, come into the socket from the given side.
    const arrive = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)]
    const c1 = [S[0] + inward[0] * len * .4, S[1] + inward[1] * len * .4], c2 = [P[0] + arrive[0] * len * .45, P[1] + arrive[1] * len * .45]
    return { n, S, P, c1, c2, d: `M${S.map(Math.round)}C${c1.map(Math.round)} ${c2.map(Math.round)} ${P.map(Math.round)}` }
  })

  if (v.straight) {
    // A pipe is a rounded bar from the edge to the socket; inside it a band of light slides along (transform only, clipped by the bar).
    layer.innerHTML = shapes.map(({ S, P, len }) => `<span class="ray" style="width:${len.toFixed(0)}px;transform:translate(${S[0].toFixed(1)}px, ${S[1].toFixed(1)}px) rotate(${Math.atan2(P[1] - S[1], P[0] - S[0]).toFixed(4)}rad)"><i></i></span>`).join('')
    layer.querySelectorAll('.ray i').forEach((water, n) => {
      if (!moving) return
      water.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(220px)' }], { duration: (220 / SPEED) * 1000, iterations: Infinity, delay: -n * 3100 }).playbackRate = speed
    })
    return
  }
  layer.innerHTML = `<svg>${shapes.map(({ d }) => `<path class="casing" d="${d}"/><path class="wall" d="${d}"/><path class="core${v.flow === 'dash' ? ' drops' : ''}" d="${d}"/>`).join('')}</svg>`
  if (v.flow === 'dash') {
    layer.style.setProperty('--drop-time', `${28 / SPEED / speed}s`)
    if (!moving) layer.classList.add('still')
  }
  if (v.flow !== 'light') return
  // A light travels each pipe toward its socket at an even pace: keyframes of translate at equal lengths along the curve, made once.
  shapes.forEach(({ S, c1, c2, P }, n) => {
    const at = s => { const u = 1 - s; return [0, 1].map(c => u * u * u * S[c] + 3 * u * u * s * c1[c] + 3 * u * s * s * c2[c] + s * s * s * P[c]) }
    const pts = Array.from({ length: 121 }, (_, i) => at(i / 120))
    const run = [0]
    for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
    const total = run[run.length - 1]
    const pointAt = f => { const want = f * total; let i = run.findIndex(r => r >= want); i = Math.max(1, i); const k = (want - run[i - 1]) / (run[i] - run[i - 1] || 1); return [0, 1].map(c => pts[i - 1][c] + (pts[i][c] - pts[i - 1][c]) * k) }
    const light = document.createElement('i')
    light.className = 'light'
    layer.append(light)
    const place = ([x, y]) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
    if (!moving) {
      light.style.transform = place(pointAt(.55 + .08 * (n % 3)))
      return
    }
    // The light runs for 80 % of the cycle, fading in at the edge and out at the socket; then a pause.
    const frames = Array.from({ length: 33 }, (_, i) => { const f = i / 32; return { transform: place(pointAt(f)), opacity: f < .1 ? f * 10 : f > .9 ? (1 - f) * 10 : 1, offset: f * .8 } })
    frames.push({ transform: place(P), opacity: 0, offset: 1 })
    const duration = (total / SPEED / .8) * 1000
    light.animate(frames, { duration, iterations: Infinity, delay: -duration * ((n * .37) % 1) }).playbackRate = speed
  })
}
