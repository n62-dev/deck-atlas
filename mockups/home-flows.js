// B5 (et-25): home's background as strands from orb to orb, after Norman's picture. Real lines in one SVG in .map: crisp strokes, widths
// like a tree (a thick trunk, medium and fine strands splitting off it and rejoining), blues from deep to bright cyan. Every line starts in
// an orb's (or the core's) middle, so the opaque disc above it cuts it exactly at the rim. Updated 10 times a second (it moves very
// slowly; 30 while the mockup's speed-up is on or the orbs move), never while the page is hidden.
// flows(svg, id, { speed, still, dim }) gives { setNodes }. A node is { x, y, r } in px from the device's middle, the core first.

// Blues, deep to bright: [r, g, b].
const BLUES = { deep: [40, 98, 168], blue: [56, 132, 204], sky: [92, 176, 228], cyan: [127, 208, 240], bright: [186, 236, 251] }
// A strand: offset from the bundle's middle line (px), width, colour, alpha, and where it splits off and rejoins (0 to 1 along the line;
// a strand from 0 to 1 with off 0 is the trunk; a rail runs the whole way at its offset).
const TRUNK = { off: 0, w: 3.2, c: 'deep', a: .75, from: 0, to: 1, halo: true }
const VARIANTS = {
  // B5a Woven: close to the picture. Bundles weave from orb to orb outside and over the device, arms from the core out to each orb, and
  // looser loops round the outside; on each a trunk with branches.
  B5a: {
    fps: 10,
    bundles: [
      { kind: 'gap', beta: 38, k: .42, strands: [TRUNK, { off: 6, w: 1.8, c: 'blue', a: .7, from: .12, to: .6 }, { off: -5, w: .8, c: 'cyan', a: .8, from: .3, to: .88 }, { off: 9, w: .6, c: 'bright', a: .7, from: .5, to: .92 }] },
      { kind: 'gap', beta: -24, k: .4, strands: [{ ...TRUNK, w: 2.2, c: 'blue', a: .6 }, { off: -5, w: 1.4, c: 'sky', a: .6, from: .2, to: .75 }, { off: 4, w: .6, c: 'bright', a: .7, from: .4, to: .9 }] },
      { kind: 'arm', strands: [{ ...TRUNK, w: 3.6 }, { off: 5, w: 1.6, c: 'sky', a: .65, from: .25, to: .8 }, { off: -6, w: .7, c: 'cyan', a: .8, from: .35, to: .95 }] },
      { kind: 'gap', beta: 66, k: .74, strands: [{ ...TRUNK, w: 1.6, c: 'blue', a: .45, halo: false }, { off: 6, w: .6, c: 'cyan', a: .5, from: .2, to: .8 }] },
    ],
  },
  // B5b Engineered: circular arcs only. Rails round the device through the orbs, petals bulging out from orb to orb, and arcs that graze
  // the core; each a ribbon of parallel rails of different widths, evenly spaced.
  B5b: {
    fps: 10,
    bundles: [
      { kind: 'rings', strands: [{ ...TRUNK, w: 2.6, a: .6 }, { off: 6, w: 1.4, c: 'sky', a: .55, rail: true }, { off: -5, w: .6, c: 'bright', a: .6, rail: true }, { off: 11, w: .6, c: 'cyan', a: .45, rail: true }] },
      { kind: 'petal', h: .3, strands: [{ ...TRUNK, w: 3 }, { off: 5, w: 1.6, c: 'blue', a: .7, rail: true }, { off: 9.5, w: .6, c: 'cyan', a: .8, rail: true }, { off: -4.5, w: .8, c: 'bright', a: .65, rail: true }] },
      { kind: 'graze', strands: [{ ...TRUNK, w: 2, c: 'blue', a: .6 }, { off: -4, w: .9, c: 'sky', a: .7, rail: true }, { off: 4, w: .6, c: 'bright', a: .6, rail: true }] },
    ],
  },
  // B5c Minimal: one trunk from orb to orb round the outside, with one fine strand splitting off and rejoining. Nothing else.
  B5c: {
    fps: 10,
    bundles: [{ kind: 'gap', beta: 40, k: .45, strands: [{ ...TRUNK, w: 2.6, a: .6, halo: false }, { off: 6, w: .7, c: 'cyan', a: .75, from: .2, to: .8 }] }],
  },
}

function flows(svg, id, { speed = 1, still = false, dim = 1 } = {}) {
  const v = VARIANTS[id]
  const stats = (window.flowStats = { draws: 0, ms: 0, worst: 0 })
  let nodes = null, from = null, blendStart = 0, bundles = [], raf = 0, last = 0

  // A seeded random, so every frame of a variant shows the same lines.
  let seed = 7
  const rand = () => ((seed = (seed + 0x6d2b79f5) | 0), (((seed ^ (seed >>> 15)) * (1 | seed)) >>> 0) / 4294967296)
  // A slow wave: period 20 to 60 s, its own phase.
  const wave = (base, amp) => ({ base, amp, T: 20 + 40 * rand(), ph: 2 * Math.PI * rand() })
  const at = (w, t) => w.base + w.amp * Math.sin((2 * Math.PI * t) / w.T + w.ph)
  const NS = 'http://www.w3.org/2000/svg'
  const rgba = (c, a) => `rgba(${BLUES[c].join(',')},${(a * dim).toFixed(3)})`

  /** One bundle per gap between neighbouring orbs (or per orb for arms, one for the rings), each with its paths. */
  function build(count) {
    seed = 7
    svg.replaceChildren()
    bundles = []
    const orbs = count - 1
    for (const spec of v.bundles) {
      const pairs = spec.kind === 'rings' ? [[0, 0]] : spec.kind === 'arm' ? Array.from({ length: orbs }, (_, i) => [0, i + 1]) : Array.from({ length: orbs }, (_, i) => [i + 1, ((i + 1) % orbs) + 1])
      for (const [a, b] of pairs) {
        const bundle = { spec, a, b, beta: wave(spec.beta ?? 0, 7), k: wave(spec.k ?? .4, .06), h: wave(spec.h ?? .3, .05), bend: wave(0, 12), strands: [] }
        for (const s of spec.strands) {
          const make = (width, color) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('stroke', color); p.setAttribute('stroke-width', width); svg.append(p); return p }
          const halo = s.halo ? make(s.w + 5, rgba(s.c, .07)) : null
          bundle.strands.push({ ...s, halo, path: make(s.w, rgba(s.c, s.a)), breathe: wave(1, .18), slide: wave(0, .06) })
        }
        bundles.push(bundle)
      }
    }
  }

  const unit = ([x, y]) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l] }
  const rot = ([x, y], deg) => { const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180); return [x * c - y * s, x * s + y * c] }
  const N = 48
  /** A cubic Bézier from p0 leaving along d0 to p3 arriving against d3, sampled. */
  const bezier = (p0, d0, l0, p3, d3, l3) => {
    const p1 = [p0[0] + d0[0] * l0, p0[1] + d0[1] * l0], p2 = [p3[0] + d3[0] * l3, p3[1] + d3[1] * l3]
    return Array.from({ length: N + 1 }, (_, i) => { const s = i / N, u = 1 - s; return [0, 1].map(c => u * u * u * p0[c] + 3 * u * u * s * p1[c] + 3 * u * s * s * p2[c] + s * s * s * p3[c]) })
  }
  /** A circular arc round (cx, cy) of radius rho from angle a0 to a1 (radians), sampled. */
  const arc = (cx, cy, rho, a0, a1) => Array.from({ length: N + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / N; return [cx + rho * Math.cos(a), cy + rho * Math.sin(a)] })
  /** The arc through P and Q whose middle stands h (px, + away from the device's middle) off the chord. */
  function arcThrough(P, Q, h) {
    const c = Math.hypot(Q.x - P.x, Q.y - P.y), m = [(P.x + Q.x) / 2, (P.y + Q.y) / 2], u = unit([Q.x - P.x, Q.y - P.y])
    let n = [-u[1], u[0]]
    if (n[0] * m[0] + n[1] * m[1] < 0) n = [-n[0], -n[1]]
    const sign = Math.sign(h), H = Math.abs(h), R = (c * c / 4 + H * H) / (2 * H), back = R - H
    const cx = m[0] - sign * n[0] * back, cy = m[1] - sign * n[1] * back
    let a0 = Math.atan2(P.y - cy, P.x - cx), a1 = Math.atan2(Q.y - cy, Q.x - cx)
    // The short way round passes through the bulge.
    while (a1 - a0 > Math.PI) a1 -= 2 * Math.PI
    while (a0 - a1 > Math.PI) a1 += 2 * Math.PI
    return arc(cx, cy, R, a0, a1)
  }

  /** The bundle's middle line at time t, from one node's middle to the other's. */
  function middle(b, t) {
    const P = nodes[b.a], Q = nodes[b.b], kind = b.spec.kind
    if (kind === 'rings') return arc(0, 0, Math.hypot(nodes[1].x, nodes[1].y), 0, 2 * Math.PI)
    const dist = Math.hypot(Q.x - P.x, Q.y - P.y), out = unit([Q.x - P.x, Q.y - P.y])
    if (kind === 'arm') {
      const dA = rot(out, -50 + at(b.bend, t)), dB = rot([-out[0], -out[1]], 45 + at(b.bend, t) / 2)
      return bezier([P.x, P.y], dA, dist * .55, [Q.x, Q.y], dB, dist * .45)
    }
    if (kind === 'petal') return arcThrough(P, Q, dist * at(b.h, t))
    if (kind === 'graze') {
      // Bulging in until it passes just outside the core's rim.
      const mid = Math.hypot((P.x + Q.x) / 2, (P.y + Q.y) / 2)
      return arcThrough(P, Q, -(mid - nodes[0].r - 3 - Math.abs(at(b.bend, t)) / 3))
    }
    const mid = [(P.x + Q.x) / 2, (P.y + Q.y) / 2], n = Math.hypot(...mid) > 4 ? unit(mid) : [-out[1], out[0]]
    const beta = (at(b.beta, t) * Math.PI) / 180, [c, s] = [Math.cos(beta), Math.sin(beta)]
    const dA = unit([out[0] * c + n[0] * s, out[1] * c + n[1] * s]), dB = unit([-out[0] * c + n[0] * s, -out[1] * c + n[1] * s])
    const l = dist * at(b.k, t)
    return bezier([P.x, P.y], dA, l, [Q.x, Q.y], dB, l)
  }

  function draw(t) {
    const begin = performance.now()
    for (const b of bundles) {
      const mid = middle(b, t)
      const normals = mid.map((_, i) => { const q = mid[Math.min(i + 1, N)], o = mid[Math.max(i - 1, 0)], d = unit([q[0] - o[0], q[1] - o[1]]); return [-d[1], d[0]] })
      for (const s of b.strands) {
        // A rail keeps its offset the whole way; a branch leaves the trunk smoothly (sin²), and comes back.
        const off = s.off * at(s.breathe, t), shift = at(s.slide, t)
        const [i0, i1] = s.rail ? [0, N] : [Math.round((s.from + shift) * N), Math.round((s.to + shift) * N)]
        let d = ''
        for (let i = Math.max(0, i0); i <= Math.min(N, i1); i++) {
          const f = s.rail || i1 === i0 ? 1 : Math.sin((Math.PI * (i - i0)) / (i1 - i0)) ** 2
          d += `${d ? 'L' : 'M'}${(mid[i][0] + normals[i][0] * off * f).toFixed(1)} ${(mid[i][1] + normals[i][1] * off * f).toFixed(1)}`
        }
        s.path.setAttribute('d', d)
        s.halo?.setAttribute('d', d)
      }
    }
    stats.draws++
    const took = performance.now() - begin
    stats.ms += took
    stats.worst = Math.max(stats.worst, took)
  }

  // The clock: seconds of the background's own time (the mockup's speed-up multiplies it); still frames stand at one moment.
  const time = () => 100 + (still ? 0 : (performance.now() / 1000) * speed)
  const blending = () => from && performance.now() - blendStart < 600
  function current() {
    if (!blending()) return nodes
    const x = (1 - Math.cos((Math.PI * (performance.now() - blendStart)) / 600)) / 2
    return nodes.map((n, i) => ({ x: from[i].x + (n.x - from[i].x) * x, y: from[i].y + (n.y - from[i].y) * x, r: from[i].r + (n.r - from[i].r) * x }))
  }
  function frame(now) {
    raf = requestAnimationFrame(frame)
    const fps = speed > 1 || blending() ? 30 : v.fps
    if (now - last < 1000 / fps - 3) return
    last = now
    const keep = nodes
    nodes = current()
    draw(time())
    nodes = keep
  }
  const moving = () => !still && dim === 1
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(raf)
    if (!document.hidden && moving()) raf = requestAnimationFrame(frame)
  })

  return {
    /** The orbs moved (choosing a game, or the screen turned): the lines follow in 0.6 s, or at once when still. */
    setNodes(next) {
      const orbs = next.slice(1).sort((p, q) => Math.atan2(p.x, -p.y) - Math.atan2(q.x, -q.y))
      next = [next[0], ...orbs]
      if (!nodes || nodes.length !== next.length) {
        build(next.length)
        const size = Math.ceil(2 * Math.max(...orbs.map(o => Math.hypot(o.x, o.y) + o.r)) * 1.75)
        svg.setAttribute('viewBox', `${-size / 2} ${-size / 2} ${size} ${size}`)
        svg.style.width = svg.style.height = `${size}px`
        from = null
      } else if (moving()) {
        from = current()
        blendStart = performance.now()
      }
      nodes = next
      if (moving()) {
        cancelAnimationFrame(raf)
        if (!document.hidden) raf = requestAnimationFrame(frame)
      } else draw(time())
    },
  }
}
