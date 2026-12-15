// The look of all mockups, and the AMOLED mode: data-style and data-amoled on <html>.
// The choice is shared by all mockups; ?amoled=1 in the address wins over it.
const LOOKS = { amoled: false, home: 'atlas', fast: false, asked: false, group: 'normal' }
try { Object.assign(LOOKS, JSON.parse(localStorage.getItem('mockup-looks'))) } catch { /* first visit */ }
for (const [key, value] of new URLSearchParams(location.search)) if (key in LOOKS) LOOKS[key] = typeof LOOKS[key] === 'boolean' ? value === '1' : value

function applyLooks() {
  const root = document.documentElement
  root.dataset.style = 'clean'
  root.dataset.home = LOOKS.home
  root.toggleAttribute('data-amoled', LOOKS.amoled)
  root.toggleAttribute('data-framed', window !== parent)
  dispatchEvent(new Event('looks'))
}
function setLooks(change) {
  Object.assign(LOOKS, change)
  localStorage.setItem('mockup-looks', JSON.stringify(LOOKS))
  applyLooks()
}
// The table runs inside 3-atlas.html, so a change on one side reaches the other.
addEventListener('storage', event => { if (event.key === 'mockup-looks') { Object.assign(LOOKS, JSON.parse(event.newValue)); applyLooks() } })

const CHOICES = {
  home: ['Home', [['atlas', 'The atlas'], ['tabs', 'Bar with 4 tabs']]],
  amoled: ['My phone has an OLED screen', [[true, 'Yes, protect it'], [false, 'No']]],
  fast: ['Wandering in AMOLED mode', [[false, 'Real speed'], [true, '60 times faster, to see it']]],
  group: ['Example group (Atlas, Chronicle, Settings)', [['normal', 'Friday table'], ['empty', 'Empty group'], ['many', 'Many decks and games'], ['long', 'Long names']]],
}
const looksHtml = keys => keys.map(key => `<h3>${CHOICES[key][0]}</h3><div class="list two">${CHOICES[key][1].map(([value, label]) =>
  `<button class="item ${LOOKS[key] === value ? 'on' : ''}" aria-pressed="${LOOKS[key] === value}" data-looks='${JSON.stringify({ [key]: value })}'>${label}</button>`).join('')}</div>`).join('')
document.addEventListener('click', event => {
  const button = event.target.closest('[data-looks]')
  if (!button) return
  setLooks(JSON.parse(button.dataset.looks))
  for (const b of button.parentElement.children) { b.classList.toggle('on', b === button); b.setAttribute('aria-pressed', b === button) }
})
applyLooks()
