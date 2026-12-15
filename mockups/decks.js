// The Atlas area: list of decks with search and filters, the triangle map, and the card of the chosen deck.
// Phone: List and Map are two views of the same search. Computer (900 px and wider): both side by side, the map on the left.
// The deck page is in deck-page.js, adding and changing a deck in deck-edit.js and deck-style.js.
const Decks = (() => {
  const { esc } = AreaKit
  const wide = matchMedia('(min-width: 900px)')
  const state = { view: 'list', text: '', player: null, style: null, chosen: null, hover: null, which: null }
  let root, group, shown

  const COLOURS = { W: '#e6dfc4', U: '#6aa5dc', B: '#645d6a', R: '#d6705e', G: '#6aab78' }
  /** Stands in for the commander's picture, which comes from Scryfall: the colours of the commander in flat stripes. */
  function artStyle(deck) {
    const colours = [...deck.colors].map(c => COLOURS[c]), step = 100 / (colours.length || 1)
    return `background:${colours.length ? `linear-gradient(115deg, ${colours.map((c, i) => `${c} ${i * step}% ${(i + 1) * step}%`).join(', ')})` : '#6b717a'}`
  }
  const art = (deck, cls = '') => `<span class="art ${cls}" style="${artStyle(deck)}" aria-hidden="true"></span>`
  /** The four shares as one flat bar. */
  const bar = mix => `<span class="bar" aria-hidden="true">${mix ? ExampleGroup.STYLES.map(s => `<i style="flex:${mix[s]};background:var(--${s})"></i>`).join('') : ''}</span>`
  const recordText = deck => { const r = ExampleGroup.deckRecord(group, deck); return r.games ? `${r.wins} of ${r.games}` : 'No games' }
  const owner = deck => ExampleGroup.playerName(group, deck.player)
  const byName = (a, b) => ExampleGroup.deckName(a).localeCompare(ExampleGroup.deckName(b))

  // ---------- What matches ----------
  const filtering = () => !!(state.text.trim() || state.player || state.style)
  function matches(deck) {
    const words = state.text.toLowerCase().split(/\s+/).filter(Boolean)
    const hay = [ExampleGroup.deckName(deck), deck.commander, deck.secondCommander, owner(deck), ...ExampleGroup.mainStyles(deck.mix)].join(' ').toLowerCase()
    return (!state.player || deck.player === state.player) && (!state.style || ExampleGroup.mainStyles(deck.mix).includes(state.style)) && words.every(w => hay.includes(w))
  }
  const found = () => group.decks.filter(matches)

  // ---------- Drawing ----------
  function top(withAdd) {
    const n = group.decks.length
    return `<div class="top"><div><h1>Atlas</h1><p>${n ? `${n} ${n === 1 ? 'deck' : 'decks'}` : 'The decks of your group'}</p></div>
      ${withAdd ? '<button class="btn primary" data-add>+ Deck</button>' : ''}</div>`
  }
  function shell() {
    if (!group.decks.length) return `<div class="page wide">${top(false)}<div class="empty"><h2>No decks yet</h2>
      <p>A commander and an owner are enough to add one. Style, bracket and link can follow whenever you know them.</p><button class="btn primary" data-add>Add the first deck</button></div></div>`
    return `<div class="page wide atlas" data-showing="${state.view}">${top(true)}
      <div class="atlas-grid">
        <div class="controls">
          <div class="searchrow"><input class="field" id="deck-search" type="search" enterkeyhint="search" autocomplete="off" placeholder="Deck, player or style" aria-label="Search decks, players and styles" value="${esc(state.text)}">
            <div class="seg views" role="group" aria-label="View"><button data-show="list">List</button><button data-show="map">Map</button></div></div>
          <div class="chips" data-chips="player" aria-label="Player"></div><div class="chips" data-chips="style" aria-label="Style"></div>
          <p class="found" aria-live="polite"></p>
        </div>
        <div class="side"><div class="map"></div><p class="caption"></p><div class="deckcard"></div></div>
        <div class="decks"></div>
      </div></div>`
  }
  function render() {
    group = ExampleGroup.current()
    if (shown !== group.kind) Object.assign(state, { view: 'list', text: '', player: null, style: null, chosen: null, hover: null, which: null })
    shown = group.kind
    root.innerHTML = shell()
    if (group.decks.length) update()
  }
  function update() {
    drawChips(); drawList(); drawMap(); drawCard()
    for (const b of root.querySelector('.seg').children) b.setAttribute('aria-pressed', b.dataset.show === state.view)
    root.querySelector('.atlas').dataset.showing = state.view
    const n = found().length
    root.querySelector('.found').innerHTML = filtering() ? `${n} of ${group.decks.length} decks <button class="link" data-clear>Clear</button>` : ''
  }
  function drawChips() {
    const chip = (kind, value, label) => `<button class="chip" aria-pressed="${state[kind] === value}" data-${kind === 'style' ? 'archetype' : kind}="${value}">${esc(label)}</button>`
    root.querySelector('[data-chips=player]').innerHTML = group.players.map(p => chip('player', p.id, p.name)).join('')
    root.querySelector('[data-chips=style]').innerHTML = ExampleGroup.STYLES.map(s => chip('style', s, s[0].toUpperCase() + s.slice(1))).join('')
  }
  function row(deck) {
    return `<button class="deck ${state.chosen === deck.id ? 'on' : ''} ${state.hover === deck.id ? 'hover' : ''}" data-deck="${deck.id}">${art(deck)}
      <span class="what"><b>${esc(ExampleGroup.deckName(deck))}</b><small>${esc(owner(deck))} · ${ExampleGroup.styleLabel(deck.mix)}${deck.bracket ? ` · B${deck.bracket}` : ''}</small></span>
      <span class="rec">${recordText(deck)}</span>${bar(deck.mix)}</button>`
  }
  function drawList() {
    const decks = found().sort(byName), styled = decks.filter(d => d.mix), plain = decks.filter(d => !d.mix)
    root.querySelector('.decks').innerHTML = !decks.length ? '<p class="none">No deck matches. <button class="link" data-clear>Clear the search</button></p>'
      : styled.map(row).join('') + (plain.length ? `<details class="plain" ${filtering() && !styled.length ? 'open' : ''}><summary>No details yet <span>${plain.length}</span></summary>${plain.map(row).join('')}</details>` : '')
  }
  function drawMap() {
    const box = root.querySelector('.map')
    DeckMap.draw(box, { decks: group.decks, lit: filtering() ? new Set(found().map(d => d.id)) : null, chosen: state.chosen, hover: state.hover, onPick: pick })
    const none = group.decks.filter(d => !d.mix).length
    root.querySelector('.caption').innerHTML = `${none ? `${none} ${none === 1 ? 'deck isn’t' : 'decks aren’t'} on the map: no style yet.<br>` : ''}Arrows: aggro beats control, control beats combo, combo beats aggro. Grey middle: midrange. Dashed: tempo.`
  }
  function drawCard() {
    const box = root.querySelector('.deckcard'), deck = group.decks.find(d => d.id === state.chosen)
    if (state.which) {
      box.innerHTML = `<div class="card which"><b>Which one?</b>${state.which.map(id => group.decks.find(d => d.id === id)).sort(byName).map(d =>
        `<button class="deck" data-pick="${d.id}">${art(d)}<span class="what"><b>${esc(ExampleGroup.deckName(d))}</b><small>${esc(owner(d))} · ${ExampleGroup.styleLabel(d.mix)}</small></span></button>`).join('')}</div>`
    } else if (deck) {
      box.innerHTML = `<div class="card chosen-deck"><button class="deck-open" data-open="${deck.id}">${art(deck, 'big')}
        <span class="what"><b>${esc(ExampleGroup.deckName(deck))}</b><small>${esc([deck.commander, deck.secondCommander].filter(Boolean).join(' + '))}</small>
        <small>${esc(owner(deck))}’s deck · ${ExampleGroup.styleLabel(deck.mix)}${deck.bracket ? ` · Bracket ${deck.bracket}` : ''}</small></span></button>
        ${bar(deck.mix)}<div class="card-actions">${deck.deckUrl ? `<a class="btn" href="https://${esc(deck.deckUrl)}" target="_blank" rel="noreferrer">Deck list ↗</a>` : ''}<button class="btn" data-open="${deck.id}">Open the deck</button></div></div>`
    } else box.innerHTML = '<p class="hint">Tap a dot to see the deck.</p>'
  }

  // ---------- Doing things ----------
  /** A tap on the map: one deck is chosen, several close together are offered in a short list. */
  function pick(decks, single) {
    state.which = decks.length > 1 ? decks.map(d => d.id) : null
    state.chosen = single ? decks[0].id : decks.length > 1 ? null : state.chosen
    if (!decks.length) state.chosen = null
    markRows(); drawMap(); drawCard(); showCard()
  }
  /** On a phone the card is under the map: bring it into view when something was chosen. */
  function showCard() { if (!wide.matches) root.querySelector('.deckcard').scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }
  function markRows() { for (const el of root.querySelectorAll('.deck[data-deck]')) el.classList.toggle('on', el.dataset.deck === state.chosen) }
  function hover(id) {
    state.hover = id
    for (const el of root.querySelectorAll('.deck[data-deck]')) el.classList.toggle('hover', el.dataset.deck === id)
    drawMap()
  }
  const open = id => DeckPage.open(root, id, { changed: () => { drawList(); drawMap(); drawCard() } })
  function add() {
    DeckEdit.open(root, { saved: deck => { state.chosen = deck.id; state.which = null; render(); AreaKit.toast(`Added ${ExampleGroup.deckName(deck)}`) }, open })
  }

  function mount(el) {
    root = el
    render()
    new ResizeObserver(() => group.decks.length && drawMap()).observe(root)
    addEventListener('looks', () => { if (shown !== LOOKS.group) render() })
    root.addEventListener('input', event => { if (event.target.id === 'deck-search') { state.text = event.target.value; state.which = null; update() } })
    root.addEventListener('hoverdeck', event => hover(event.detail))
    root.addEventListener('mouseover', event => { const el = event.target.closest('.decks .deck[data-deck]'); if (wide.matches && el && el.dataset.deck !== state.hover) hover(el.dataset.deck) })
    root.addEventListener('mouseout', event => { if (wide.matches && event.target.closest('.decks .deck') && !event.relatedTarget?.closest?.('.decks .deck')) hover(null) })
    root.addEventListener('click', event => {
      const get = name => event.target.closest(`[data-${name}]`)?.dataset[name]
      const player = get('player'), style = get('archetype'), view = get('show'), deck = get('deck'), chosen = get('pick')
      if (event.target.closest('[data-add]')) add()
      else if (event.target.closest('[data-clear]')) { Object.assign(state, { text: '', player: null, style: null, which: null }); render() }
      else if (player) { state.player = state.player === player ? null : player; state.which = null; update() }
      else if (style) { state.style = state.style === style ? null : style; state.which = null; update() }
      else if (view) { state.view = view; update(); drawMap() }
      else if (chosen) { state.chosen = chosen; state.which = null; markRows(); drawMap(); drawCard(); showCard() }
      else if (get('open')) open(get('open'))
      else if (deck) { if (wide.matches) { state.chosen = deck; state.which = null; markRows(); drawMap(); drawCard() } else open(deck) }
    })
  }
  return { mount, art, bar, artStyle }
})()
MOUNT.atlas = Decks.mount
