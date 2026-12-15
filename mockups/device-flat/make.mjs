// Writes the flat SVG parts of the atlas device: node mockups/device-flat/make.mjs
// Plain shapes: one colour per shape, and gradients only for the blue glow.
// The canvas is 1200 wide, the device 1000; 0 0 is the middle and angles start at the top.
import { writeFileSync } from 'node:fs'

const C = { disc: '#15181d', band: '#1d2127', deep: '#0c0e11', line: '#343a43', gold: '#cba962', dim: '#7d6b43', light: '#7dd3fc', white: '#e3f6ff' }

const f = n => +n.toFixed(2)
const at = (r, a) => `${f(r * Math.sin(a * Math.PI / 180))} ${f(-r * Math.cos(a * Math.PI / 180))}`
const around = (n, draw) => Array.from({ length: n }, (_, i) => draw(i * 360 / n)).join('')
const arc = (r, from, to) => `M${at(r, from)}A${r} ${r} 0 0 1 ${at(r, to)}`
const ring = (r, width, color) => `<circle r="${r}" fill="none" stroke="${color}" stroke-width="${width}"/>`
const diamond = (r, a, w, h, color) => `<path d="M0${-h}L${w} 0L0 ${h}L${-w} 0Z" transform="rotate(${a}) translate(0 ${-r})" fill="${color}"/>`
const svg = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-600 -600 1200 1200" width="1200" height="1200">\n${body}\n</svg>\n`

// The glow is a gradient, not a filter, so phones can turn the parts cheaply. It fades to both sides of radius r.
const halo = (id, r, spread, strength = .6) => {
  const end = r + spread, stop = (radius, opacity) => `<stop offset="${f(radius / end * 1000) / 1000}" stop-color="${C.light}" stop-opacity="${opacity}"/>`
  return `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${end}">${stop(r - spread, 0)}${stop(r - spread / 2, strength * .22)}${stop(r, strength)}${stop(r + spread / 2, strength * .22)}${stop(end, 0)}</radialGradient>`
}
const glowRing = (id, r, spread, width) => `${ring(r, spread * 2, `url(#${id})`)}${ring(r, width, C.white)}`
const spark = id => `<radialGradient id="${id}"><stop offset="0" stop-color="${C.light}" stop-opacity=".7"/><stop offset=".45" stop-color="${C.light}" stop-opacity=".2"/><stop offset="1" stop-color="${C.light}" stop-opacity="0"/></radialGradient>`

// A plate on the rim: follows the edge outside, bulges inwards, w degrees to each side.
const plate = (a, w, depth) => `<path d="${arc(500, a - w, a + w)}Q${at(500 - depth, a + w * .4)} ${at(500 - depth, a)}Q${at(500 - depth, a - w * .4)} ${at(500, a - w)}Z" fill="${C.gold}"/>`
const jewel = (r, a) => diamond(r, a, 13, 21, C.deep) + diamond(r, a, 6, 12, C.light)

// A blade of the swirl: w degrees wide at the edge of the portal, then bending inwards to a point at radius r, turn degrees on.
const blade = (a, w, r, turn, opacity) => {
  const tip = at(r, a + turn), bend = (450 + r) / 2
  return `<path d="${arc(450, a, a + w)}A${f(bend * .97)} ${f(bend * .97)} 0 0 1 ${tip}A${bend} ${bend} 0 0 0 ${at(450, a)}Z" opacity="${opacity}"/>`
}

const gearEdge = (n, root, tip) => around(n, a => {
  const step = 360 / n
  return `${a ? 'L' : 'M'}${at(root, a - step * .3)}L${at(tip, a - step * .18)}L${at(tip, a + step * .18)}L${at(root, a + step * .3)}`
}) + 'Z'

const parts = {
  base: svg(`<defs>${halo('glow', 407, 62)}${halo('core', 212, 46, .4)}</defs>
<circle r="499" fill="${C.disc}"/>${ring(470, 2, C.dim)}
${around(4, a => plate(a, 15, 48) + plate(a + 45, 10, 34))}
${around(4, a => jewel(476, a) + diamond(484, a + 45, 5, 10, C.deep))}
<circle r="385" fill="${C.deep}"/>${glowRing('glow', 407, 62, 6)}
<g fill="${C.gold}">${around(12, a => a % 90 === 0 ? '' : `<rect x="-6" y="-450" width="12" height="18" rx="2" transform="rotate(${a})"/>`)}</g>
<circle r="212" fill="${C.deep}"/>${glowRing('core', 212, 46, 0)}`),

  ring: svg(`<defs>${spark('spark')}</defs>
${ring(340, 80, C.band)}${ring(379, 3, C.gold)}${ring(304, 8, C.gold)}
<g stroke="${C.gold}">${around(120, a => a % 30 ? `<path d="M0-378V-366" stroke-width="2" opacity=".6" transform="rotate(${a})"/>` : '')}${around(12, a => `<path d="M0-378V-354" stroke-width="5" transform="rotate(${a})"/>`)}</g>
<g fill="none" stroke-linecap="round">${around(6, a => `<path d="${arc(331, a + 10, a + 50)}" stroke="${C.dim}" stroke-width="20"/><path d="${arc(331, a + 10, a + 50)}" stroke="${C.band}" stroke-width="15"/><path d="${arc(331, a + 12, a + 48)}" stroke="${C.gold}" stroke-width="3"/>`)}</g>
${around(3, a => `<circle r="34" cy="-331" fill="url(#spark)" transform="rotate(${a})"/>${diamond(331, a, 7, 15, C.white)}${diamond(331, a + 60, 6, 13, C.gold)}`)}`),

  // The middle 420 stay empty for text.
  gear: svg(`<defs>${halo('inner', 216, 12, .7)}</defs>
${ring(246, 62, C.disc)}
<path d="${gearEdge(36, 280, 294)}M${at(268, 0)}A268 268 0 1 0 ${at(268, 180)}A268 268 0 1 0 ${at(268, 0)}Z" fill="${C.gold}" fill-rule="evenodd"/>
<path d="${around(12, a => `M${at(262, a)}Q${at(202, a + 15)} ${at(262, a + 30)}`)}" fill="none" stroke="${C.gold}" stroke-width="3.5"/>
${around(12, a => diamond(250, a, 7, 14, C.gold) + `<circle r="4.5" cy="-252" fill="${C.light}" transform="rotate(${a + 15})"/>`)}
${glowRing('inner', 216, 12, 3)}`),

  // Points straight up; the app turns it round the middle of the canvas.
  pointer: svg(`<defs>${spark('spark')}</defs>
<ellipse cy="-448" rx="92" ry="140" fill="url(#spark)"/>
<g fill="${C.gold}" stroke="${C.deep}" stroke-width="6" stroke-linejoin="round" paint-order="stroke">${[1, -1].map(x => `<path d="M0-322L${x * 22}-322C${x * 78}-372 ${x * 74}-448 ${x * 20}-522C${x * 44}-446 ${x * 44}-392 0-350Z"/>`).join('')}
<rect x="-44" y="-326" width="88" height="20" rx="10"/></g>
<path d="M0-562L25-440L0-368L-25-440Z" fill="${C.light}"/><path d="M0-562V-368L-25-440Z" fill="${C.white}"/>`),

  // The frame round a portal; the hole of 840 shows portal-light below it.
  portal: svg(`<defs>${halo('glow', 424, 34)}</defs>
${ring(462, 64, C.disc)}${ring(490, 5, C.gold)}${ring(456, 2, C.line)}
${around(4, a => plate(a, 17, 56) + jewel(473, a) + diamond(473, a + 45, 6, 13, C.gold))}
${glowRing('glow', 424, 34, 6)}`),

  // What stands in the portal: dark in the middle for the icon, bright at the edge, three blades that circle when it turns.
  'portal-light': svg(`<defs><radialGradient id="deep" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="450"><stop offset=".3" stop-color="#0a1219"/><stop offset=".7" stop-color="#123a50"/><stop offset="1" stop-color="#4fb4e4"/></radialGradient></defs>
<circle r="450" fill="url(#deep)"/>
<g fill="${C.light}">${around(3, a => blade(a, 62, 190, 160, .3) + blade(a + 22, 24, 215, 150, .45))}</g>`),
}

for (const [name, content] of Object.entries(parts)) writeFileSync(new URL(`${name}.svg`, import.meta.url), content)
console.log('Wrote', Object.keys(parts).map(name => `${name}.svg`).join(', '))
