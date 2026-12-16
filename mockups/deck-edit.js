// Adding and changing a deck. Only the commander and the owner are needed, the rest can follow.
// The same owner and commander as a deck that exists offers that deck instead of making a second one; "add it anyway" is for a real second deck.
const DeckEdit = (() => {
  const { esc } = AreaKit
  // What Scryfall would suggest. The real app asks Scryfall while typing; offline the typed name is kept as it is.
  const known = () => [...new Set([...ExampleGroup.get('many').decks.map(d => d.commander), 'Krenko, Tin Street Kingpin', 'Kraum, Ludevic’s Opus', 'Krav, the Unredeemed'])]
  const shortName = (first, second) => { const part = n => n.split(',')[0].trim(); return (second ? `${part(first)} + ${part(second)}` : part(first)).slice(0, 40) }

  /** `deck`: the deck being changed, none for a new one. `style`: open the style first. `saved(deck)` runs after saving; `open(id)` shows another deck. */
  function open(area, { deck, style = false, saved, open: openDeck }) {
    const group = ExampleGroup.current()
    const form = { commander: deck?.commander ?? '', second: deck?.secondCommander ?? '', owner: deck?.player ?? group.me, newOwner: '', label: deck?.label ?? '',
      labelTouched: !!deck, bracket: deck?.bracket ?? null, url: deck?.deckUrl ?? '', mix: deck?.mix ?? null, askSecond: !!deck?.secondCommander, newPlayer: false, deleting: false, pickOwner: false, anyway: null }
    const el = AreaKit.openSub(area, deck ? 'Change the deck' : 'New deck', `
      <label class="label" for="e-commander">Commander</label>
      <input class="field" id="e-commander" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Name of the commander" value="${esc(form.commander)}">
      <div class="suggest" id="e-suggest"></div>
      <div id="e-second"></div>
      <div id="e-who"></div><div id="e-new"></div><div id="e-dup"></div>
      <label class="label" for="e-label">Short name <small>(shown in lists and at the table)</small></label>
      <input class="field" id="e-label" maxlength="40" autocomplete="off" value="${esc(form.label)}">
      <span class="label">Bracket <small>(optional)</small></span><div class="chips wrap" id="e-bracket"></div>
      <label class="label" for="e-url">Link to the deck list <small>(optional)</small></label>
      <input class="field" id="e-url" type="url" inputmode="url" autocapitalize="off" autocomplete="off" placeholder="Moxfield, Archidekt or similar" value="${esc(form.url)}">
      <span class="label">Style <small>(optional)</small></span><button class="style-row" id="e-style"></button>
      <button class="btn primary wide" id="e-save"></button>
      ${deck ? '<div id="e-delete"></div>' : ''}`, deck ? 'Deck' : 'Cancel')
    const $in = id => el.querySelector(`#e-${id}`)
    const duplicate = () => {
      const found = deck || form.newPlayer ? null : group.decks.find(d => d.player === form.owner && d.commander.trim().toLowerCase() === form.commander.trim().toLowerCase())
      return found && found.id !== form.anyway ? found : null
    }
    const valid = () => form.commander.trim() && (!form.newPlayer || form.newOwner.trim())

    function refresh() {
      const dup = duplicate(), text = form.commander.trim().toLowerCase()
      $in('suggest').innerHTML = text.length > 1 ? known().filter(n => n.toLowerCase().includes(text) && n.toLowerCase() !== text).slice(0, 4).map(n => `<button class="chip" data-suggest="${esc(n)}">${esc(n)}</button>`).join('') : ''
      $in('second').innerHTML = form.askSecond
        ? `<label class="label" for="e-second-in">Second commander <small>(partner, background)</small></label><input class="field" id="e-second-in" autocomplete="off" placeholder="Name of the second commander" value="${esc(form.second)}">`
        : '<button class="link add-second" data-second>+ A second commander</button>'
      const asked = form.pickOwner || form.newPlayer || form.owner !== group.me
      $in('who').innerHTML = asked ? '<span class="label">Whose deck is it?</span><div class="chips wrap" id="e-owner"></div>' : '<button class="link add-second" data-who>+ A deck for someone else</button>'
      if (asked) $in('owner').innerHTML = group.players.map(p => `<button class="chip" aria-pressed="${!form.newPlayer && form.owner === p.id}" data-owner="${p.id}">${esc(p.name)}</button>`).join('')
        + `<button class="chip" aria-pressed="${form.newPlayer}" data-owner="new">+ Someone new</button>`
      $in('new').innerHTML = form.newPlayer ? `<input class="field" id="e-new-name" maxlength="40" autocomplete="off" placeholder="Their name" value="${esc(form.newOwner)}">` : ''
      $in('bracket').innerHTML = [1, 2, 3, 4, 5].map(n => `<button class="chip" aria-pressed="${form.bracket === n}" data-bracket="${n}">${n}</button>`).join('')
      const mix = form.mix
      $in('style').innerHTML = mix ? `${Decks.bar(mix)}<span class="what"><b>${ExampleGroup.styleLabel(mix)}</b><small>${ExampleGroup.STYLES.filter(s => mix[s]).map(s => `${s} ${mix[s]}`).join(' · ')}</small></span><span class="go">Change ›</span>`
        : '<span class="what"><b>Not set yet</b></span><span class="go">Add ›</span>'
      const yours = dup?.player === group.me, whose = dup && esc(ExampleGroup.playerName(group, dup.player))
      $in('dup').innerHTML = dup ? `<div class="card dup"><b>${yours ? 'You already have' : `${whose} already has`} this deck.</b>
        <button class="btn primary wide" data-opendup>Open ${yours ? 'your' : `${whose}’s`} ${esc(ExampleGroup.deckName(dup))}</button>
        <button class="link anyway" data-anyway>It’s a different deck, add it anyway</button></div>` : ''
      const save = $in('save')
      save.hidden = !!dup
      save.disabled = !valid()
      save.textContent = deck ? 'Save' : 'Add the deck'
      if (deck) $in('delete').innerHTML = form.deleting
        ? '<div class="card dup"><b>Delete this deck?</b><button class="btn danger wide" data-delete="yes">Delete</button><button class="btn quiet wide" data-delete="no">Keep it</button></div>'
        : '<button class="btn danger wide" data-delete="ask">Delete this deck</button>'
    }
    function typed(input, field) {
      form[field] = input.value
      if (field === 'commander' || field === 'second') { if (!form.labelTouched) $in('label').value = form.label = shortName(form.commander, form.second) }
      if (field === 'commander') refresh()
      else $in('save').disabled = !valid()
    }
    el.addEventListener('input', event => {
      const field = { 'e-commander': 'commander', 'e-second-in': 'second', 'e-new-name': 'newOwner', 'e-url': 'url' }[event.target.id]
      if (field) typed(event.target, field)
      if (event.target.id === 'e-label') { form.label = event.target.value; form.labelTouched = true }
    })
    el.addEventListener('click', event => {
      const get = name => event.target.closest(`[data-${name}]`)?.dataset[name]
      const suggest = get('suggest'), owner = get('owner'), bracket = get('bracket'), erase = get('delete')
      if (suggest) { form.commander = suggest; $in('commander').value = suggest; if (!form.labelTouched) $in('label').value = form.label = shortName(suggest, form.second) }
      else if (owner) { form.newPlayer = owner === 'new'; if (owner !== 'new') form.owner = owner }
      else if (bracket) form.bracket = form.bracket === Number(bracket) ? null : Number(bracket)
      else if (event.target.closest('[data-second]')) form.askSecond = true
      else if (event.target.closest('[data-who]')) form.pickOwner = true
      else if (event.target.closest('#e-style')) { DeckStyle.open(area, { name: form.label || form.commander || 'the deck', mix: form.mix, use: mix => { form.mix = mix; refresh() } }); return }
      else if (erase === 'ask' || erase === 'no') form.deleting = erase === 'ask'
      else if (erase === 'yes') { group.decks.splice(group.decks.indexOf(deck), 1); saved(null); return }
      else if (event.target.closest('[data-opendup]')) return AreaKit.back(() => openDeck(duplicate().id))
      else if (event.target.closest('[data-anyway]')) form.anyway = duplicate().id
      else if (event.target.closest('#e-save')) return save()
      else return
      refresh()
    })
    function save() {
      let owner = form.owner
      if (form.newPlayer) { owner = `p${group.players.length + 1}`; group.players.push({ id: owner, name: form.newOwner.trim(), usesApp: false }) }
      const fields = { player: owner, commander: form.commander.trim(), secondCommander: form.askSecond ? form.second.trim() : '', label: form.label.trim() || shortName(form.commander, form.second),
        bracket: form.bracket, mix: form.mix, deckUrl: form.url.trim().replace(/^https?:\/\//, '') }
      const result = deck ? Object.assign(deck, fields) : (group.decks.push({ id: `d${group.decks.length + 1}`, colors: '', strength: 1, ...fields }), group.decks.at(-1))
      deck ? saved(result) : AreaKit.back(() => saved(result))
    }
    refresh()
    if (style) DeckStyle.open(area, { name: form.label || form.commander, mix: form.mix, use: mix => { form.mix = mix; refresh() } })
  }
  return { open }
})()
