// The triangle map, drawn as SVG at the size of its box. Geometry from docs/atlas-design.md: aggro on top, combo bottom left, control bottom right,
// midrange in the middle (a share of it pulls on each corner like m/3). Zones are guides: the three corners, the midrange hexagon and the tempo band.
const DeckMap = (() => {
  const TRIANGLE = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]                // corners as (aggro, control, combo)
  const clip = (polygon, inside) => polygon.flatMap((p, i) => {      // keeps the part where inside(p) >= 0
    const q = polygon[(i + 1) % polygon.length], fp = inside(p), fq = inside(q), out = []
    if (fp >= 0) out.push(p)
    if ((fp >= 0) !== (fq >= 0)) { const t = fp / (fp - fq); out.push(p.map((v, j) => v + t * (q[j] - v))) }
    return out
  })
  const zone = (...rules) => rules.reduce((polygon, rule) => clip(polygon, rule), TRIANGLE)
  const ZONES = [
    ['aggro', zone(p => p[0] - p[1], p => p[0] - p[2])], ['control', zone(p => p[1] - p[0], p => p[1] - p[2])], ['combo', zone(p => p[2] - p[0], p => p[2] - p[1])],
    ['midrange', zone(p => .55 - p[0], p => .55 - p[1], p => .55 - p[2])],
    ['tempo', zone(p => p[0] - .3, p => p[1] - .3, p => .15 - p[2])],
  ]
  /** The corner shares with midrange folded in. */
  const sharesOf = m => [m.aggro + m.midrange / 3, m.control + m.midrange / 3, m.combo + m.midrange / 3].map(v => v / 100)

  /** Where things lie in a box of this size. `big` leaves room for the names beside the dots. */
  function layout(width, height) {
    const side = Math.min(width - 56, (height - 70) / .866), top = (height - side * .866) / 2 + 2
    const corner = [[width / 2, top], [width / 2 + side / 2, top + side * .866], [width / 2 - side / 2, top + side * .866]]
    return { corner, at: p => [0, 1].map(axis => p[0] * corner[0][axis] + p[1] * corner[1][axis] + p[2] * corner[2][axis]) }
  }
  const words = (name, max = 18) => name.length > max ? `${name.slice(0, max - 1)}…` : name

  /** Decks on exactly the same spot are one dot. */
  function dotsOf(decks, at) {
    const dots = new Map()
    for (const deck of decks) {
      const mix = ExampleGroup.mixShares(deck.mix)
      if (!mix) continue
      const [x, y] = at(sharesOf(mix)), key = `${x.toFixed(2)} ${y.toFixed(2)}`
      if (!dots.has(key)) dots.set(key, { x, y, decks: [] })
      dots.get(key).decks.push(deck)
    }
    return [...dots.values()]
  }

  /** Names go beside the dots where they fit, chosen and lit ones first; a dot without room stays without a name. */
  function nameDots(dots, width, height, priority, nameable) {
    const taken = [], named = new Map()
    const apart = (a, b) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y
    const spot = (dot, d) => ({ x: dot.x - d, y: dot.y - d, w: 2 * d, h: 2 * d, of: dot })
    const marks = dots.map(dot => spot(dot, dot.decks.length > 1 ? 12 : 9))
    for (const dot of [...dots].filter(nameable).sort((a, b) => priority(b) - priority(a))) {
      const text = dot.decks.length > 1 ? `${dot.decks.length} decks` : words(ExampleGroup.deckName(dot.decks[0])), w = text.length * 6.6 + 4, h = 15, r = dot.decks.length > 1 ? 12 : 9
      for (const [x, y, anchor] of [[dot.x + r + 2, dot.y - h / 2, 'start'], [dot.x - r - 2 - w, dot.y - h / 2, 'end'], [dot.x - w / 2, dot.y - r - h, 'middle'], [dot.x - w / 2, dot.y + r, 'middle']]) {
        const box = { x, y, w, h }
        if (x < 2 || y < 2 || x + w > width - 2 || y + h > height - 2) continue
        if (!marks.every(mark => mark.of === dot || apart(mark, box)) || !taken.every(other => apart(other, box))) continue
        taken.push(box); named.set(dot, { text, x: anchor === 'start' ? x : anchor === 'end' ? x + w : x + w / 2, y: y + 11.500, anchor }); break
      }
    }
    return { named, fits: box => box.x >= 2 && box.y >= 2 && box.x + box.w <= width - 2 && box.y + box.h <= height - 2 && marks.every(mark => apart(mark, box)) && taken.every(other => apart(other, box)) }
  }

  /**
   * Draws the map into `box`. `lit`: the decks that match search and filters, or null when nothing is chosen; the others fade.
   * `chosen` and `hover` are deck ids. `onPick(decks)` gets the decks near a tap. `names`: true names every dot where it fits (a computer),
   * 'lit' only the chosen deck and those a search or filter found (a phone), false none (the small map in a form).
   */
  function draw(box, { decks, lit = null, chosen = null, hover = null, names = true, dot = null, onPick = null }) {
    const width = box.clientWidth, height = box.clientHeight
    if (!width || !height) return
    const { corner, at } = layout(width, height), polygon = zone => zone.map(p => at(p).map(v => v.toFixed(1)).join(',')).join(' ')
    const dots = dotsOf(decks, at), isLit = d => !lit || d.decks.some(x => lit.has(x.id)), isThis = (d, id) => id && d.decks.some(x => x.id === id)
    const nameable = d => names === true || isThis(d, chosen) || isThis(d, hover) || (lit && isLit(d))
    const { named, fits } = names ? nameDots(dots, width, height, d => (isThis(d, chosen) ? 4 : 0) + (isThis(d, hover) ? 3 : 0) + (lit && isLit(d) ? 2 : 0), nameable) : { named: new Map(), fits: () => true }
    const [midX, midY] = at([.333, .333, .333]), [tempoX, tempoY] = at([.45, .45, .1])
    const showMidrange = fits({ x: midX - 28, y: midY - 8, w: 56, h: 16 }), showTempo = fits({ x: tempoX - 14, y: tempoY - 14, w: 28, h: 28 })
    const middle = [0, 1].map(axis => (corner[0][axis] + corner[1][axis] + corner[2][axis]) / 3)
    const edge = (from, to, label) => {                            // an arrow just outside an edge, pointing the way it wins
      const [x1, y1] = corner[from], [x2, y2] = corner[to], mx = (x1 + x2) / 2, my = (y1 + y2) / 2, angle = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI
      const length = Math.hypot(mx - middle[0], my - middle[1])
      return `<path class="arrow" d="M-7 0H6M2 -4.500 6.500 0 2 4.500" transform="translate(${mx + (mx - middle[0]) / length * 13} ${my + (my - middle[1]) / length * 13}) rotate(${angle})"><title>${label}</title></path>`
    }
    const style = s => `var(--${s})`
    box.innerHTML = `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Triangle map of the decks">
      ${ZONES.map(([name, z]) => `<polygon class="zone ${name}" points="${polygon(z)}"/>`).join('')}
      <polygon class="outline" points="${corner.map(c => c.join(',')).join(' ')}"/>
      ${edge(0, 1, 'Aggro beats control')}${edge(1, 2, 'Control beats combo')}${edge(2, 0, 'Combo beats aggro')}
      <text class="corner" x="${corner[0][0]}" y="${corner[0][1] - 9}" text-anchor="middle" fill="${style('aggro')}">Aggro</text>
      <text class="corner" x="${corner[2][0]}" y="${corner[2][1] + 21}" text-anchor="middle" fill="${style('combo')}">Combo</text>
      <text class="corner" x="${corner[1][0]}" y="${corner[1][1] + 21}" text-anchor="middle" fill="${style('control')}">Control</text>
      ${showMidrange ? `<text class="zone-name" x="${midX}" y="${midY + 4}" text-anchor="middle">Midrange</text>` : ''}
      ${showTempo ? `<text class="zone-name" transform="translate(${tempoX} ${tempoY}) rotate(60)" text-anchor="middle" dy="3">Tempo</text>` : ''}
      ${dots.map((d, i) => {
        const on = isThis(d, chosen), near = isThis(d, hover), multi = d.decks.length > 1, r = multi ? 10 : 6.5, label = named.get(d)
        return `<g class="dot ${on ? 'chosen' : ''} ${near ? 'near' : ''} ${isLit(d) ? '' : 'faded'}" transform="translate(${d.x} ${d.y})">
          ${on || near ? `<circle class="halo" r="${r + 6}"/>` : ''}<circle r="${r}"/>${multi ? `<text class="count" y="4" text-anchor="middle">${d.decks.length}</text>` : ''}</g>
          ${label ? `<text class="name ${on ? 'chosen' : ''} ${isLit(d) ? '' : 'faded'}" x="${label.x}" y="${label.y}" text-anchor="${label.anchor}">${label.text}</text>` : ''}`
      }).join('')}
      ${dot ? `<g class="dot chosen ${dot.complete ? '' : 'hollow'}" transform="translate(${at(dot.shares).join(' ')})"><circle class="halo" r="12"/><circle r="6.500"/></g>` : ''}
    </svg>`
    box.onclick = onPick && (event => {
      const area = box.getBoundingClientRect(), x = event.clientX - area.left, y = event.clientY - area.top
      const near = dots.filter(d => Math.hypot(d.x - x, d.y - y) <= 24).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
      onPick(near.flatMap(d => d.decks), near.length === 1 && near[0].decks.length === 1)
    })
    box.onmousemove = onPick && (event => {                          // a pointing mouse lights up the nearest deck's row
      const area = box.getBoundingClientRect(), x = event.clientX - area.left, y = event.clientY - area.top
      const d = dots.filter(d => Math.hypot(d.x - x, d.y - y) <= 24).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]
      box.dispatchEvent(new CustomEvent('hoverdeck', { detail: d?.decks[0].id ?? null }))
    })
    box.onmouseleave = () => box.dispatchEvent(new CustomEvent('hoverdeck', { detail: null }))
  }
  return { draw, sharesOf }
})()
