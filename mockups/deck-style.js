// Entering the style: a row for each archetype with − and + in steps of 5 (holding keeps counting), "20 left to give", and a dot that moves on a small map.
// It can be used when nothing is left to give, or when all four are empty (no style yet).
const DeckStyle = (() => {
  const HINTS = { aggro: 'Wins by attacking', control: 'Answers threats, wins late', combo: 'Cards that win on the spot', midrange: 'A bit of everything' }
  const cap = s => s[0].toUpperCase() + s.slice(1)

  function open(area, { name, mix, use }) {
    const value = Object.fromEntries(ExampleGroup.STYLES.map(s => [s, mix?.[s] ?? 0]))
    const el = AreaKit.openSub(area, `Style of ${name}`, `
      <p class="hint steps">Share out 100 points, in steps of 5.</p>
      <div class="card style-card"><div class="mini"></div><p class="left" id="left" aria-live="polite"></p>
      ${ExampleGroup.STYLES.map(s => `<div class="share"><i style="background:var(--${s})"></i><span class="what"><b>${cap(s)}</b><small>${HINTS[s]}</small></span>
        <button class="step" data-step="${s}" data-by="-5" aria-label="Less ${s}">−</button><output id="v-${s}">0</output><button class="step" data-step="${s}" data-by="5" aria-label="More ${s}">+</button></div>`).join('')}</div>
      <button class="btn primary wide" id="use"></button><button class="btn quiet wide" id="clear">Clear all four</button>`, 'Deck')
    const total = () => Object.values(value).reduce((a, b) => a + b, 0)
    function refresh() {
      const left = 100 - total()
      for (const s of ExampleGroup.STYLES) {
        el.querySelector(`#v-${s}`).textContent = value[s]
        el.querySelector(`[data-step=${s}][data-by="-5"]`).disabled = value[s] === 0
        el.querySelector(`[data-step=${s}][data-by="5"]`).disabled = left === 0
      }
      el.querySelector('#left').textContent = left > 0 ? (left === 100 ? '100 left to give' : `${left} left to give`) : 'All 100 given'
      el.querySelector('#left').classList.toggle('done', left === 0)
      const button = el.querySelector('#use')
      button.disabled = left !== 0 && left !== 100
      button.textContent = left === 100 ? 'Leave the style empty' : 'Use this style'
      const shares = total() ? DeckMap.sharesOf({ aggro: value.aggro * 100 / total(), control: value.control * 100 / total(), combo: value.combo * 100 / total(), midrange: value.midrange * 100 / total() }) : null
      DeckMap.draw(el.querySelector('.mini'), { decks: [], names: false, dot: shares && { shares, complete: left === 0 } })
    }
    // − and +: one step when the finger goes down, then about six a second while it stays. One finger at a time; lifting or leaving stops.
    let held = null
    const stepBy = button => { if (button.disabled) return stop(); value[button.dataset.step] += Number(button.dataset.by); refresh() }
    function stop() { if (held) { clearTimeout(held.timer); held = null } }
    el.addEventListener('pointerdown', event => {
      const button = event.target.closest('[data-step]')
      if (!button || held || button.disabled) return
      held = { pointer: event.pointerId }
      stepBy(button)
      const again = () => { if (!held) return; stepBy(button); if (held) held.timer = setTimeout(again, 160) }
      held.timer = setTimeout(again, 450)
    })
    for (const type of ['pointerup', 'pointercancel', 'pointerout']) el.addEventListener(type, event => { if (held?.pointer === event.pointerId) stop() })
    el.addEventListener('contextmenu', event => { if (event.target.closest('[data-step]')) event.preventDefault() })
    el.addEventListener('click', event => {
      const step = event.target.closest('[data-step]')
      if (step && event.detail === 0) stepBy(step)                     // a keyboard; fingers and mice step on pointerdown
      if (event.target.closest('#clear')) { for (const s in value) value[s] = 0; refresh() }
      if (event.target.closest('#use')) AreaKit.back(() => use(total() ? { ...value } : null))
    })
    refresh()
  }
  return { open }
})()
