// The atlas device and its portals: flat rings drawn in SVG, as in the first version's plain style. Looks are in device.css.
// .gear turns; the light in the middle and the portals stand still.
const around = (n, draw) => Array.from({ length: n }, (_, i) => draw(i * 360 / n)).join('')
const arc = (r, from, to) => {
  const at = a => [r * Math.sin(a * Math.PI / 180), -r * Math.cos(a * Math.PI / 180)].map(v => v.toFixed(2)).join(' ')
  return `M${at(from)}A${r} ${r} 0 0 1 ${at(to)}`
}
const deviceHtml = () => `<span class="device"><i></i><svg class="gear" viewBox="-100 -100 200 200" aria-hidden="true"><circle class="groove" r="80"/>
  ${around(3, a => `<path d="${arc(71, a + 9, a + 111)}"/><circle class="stud" r="3.4" cy="-71" transform="rotate(${a})"/>`)}</svg></span>`
const portalHtml = icon => `<span class="ring">${icon}</span>`
