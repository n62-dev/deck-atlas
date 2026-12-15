// What Atlas, Chronicle and Settings share: escaping text, a short message, and full-screen sub pages that Android's back button closes.
const AreaKit = (() => {
  const esc = text => String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  const BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7"/></svg>'

  function toast(text) {
    document.querySelector('#toast')?.remove()
    const el = Object.assign(document.createElement('div'), { id: 'toast', textContent: text })
    el.setAttribute('role', 'status')
    document.body.append(el)
    setTimeout(() => el.remove(), 2600)
  }

  /** A page over the area, with `title` and a way back. `html` is its content. Closing it is `history.back()`, so the back button does the same. */
  const subs = []
  function openSub(area, title, html, backLabel = 'Back') {
    const el = Object.assign(document.createElement('div'), { className: 'sub' })
    el.innerHTML = `<div class="page"><div class="subtop"><button class="back" data-back>${BACK}${esc(backLabel)}</button><h2>${esc(title)}</h2></div>${html}</div>`
    el.querySelector('[data-back]').onclick = () => history.back()
    area.append(el)
    subs.push(el)
    history.pushState({ id: area.id, sub: subs.length }, '')
    return el
  }
  addEventListener('popstate', ({ state }) => { while (subs.length > (state?.sub ?? 0)) subs.pop().remove() })

  /** Closes the top sub page; `then` runs once it has gone, for opening another one. */
  function back(then) {
    if (then) addEventListener('popstate', () => setTimeout(then), { once: true })
    history.back()
  }

  return { esc, toast, openSub, back }
})()
