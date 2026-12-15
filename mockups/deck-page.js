// The deck page: style, bracket, record, who else played it, link. Only whoever may change the deck sees "Change".
const DeckPage = (() => {
  const { esc } = AreaKit

  function open(area, id, { changed }) {
    const group = ExampleGroup.current(), deck = group.decks.find(d => d.id === id), ownerOf = ExampleGroup.playerName(group, deck.player)
    const mine = ExampleGroup.mayEdit(group, deck), guest = !group.players.find(p => p.id === deck.player).usesApp
    const record = ExampleGroup.deckRecord(group, deck), others = ExampleGroup.playedByOthers(group, deck)
    const both = [deck.commander, deck.secondCommander].filter(Boolean).join(' + ')
    const mix = ExampleGroup.mixShares(deck.mix)
    const el = AreaKit.openSub(area, ExampleGroup.deckName(deck), `
      <div class="banner">${Decks.art(deck)}</div>
      ${both !== ExampleGroup.deckName(deck) ? `<p class="full">${esc(both)}</p>` : ''}
      <p class="owner"><b>${esc(ownerOf)}</b>’s deck${deck.bracket ? ` · Bracket ${deck.bracket}` : ''}</p>
      <div class="card-actions">${mine ? '<button class="btn" data-change>Change the deck</button>' : ''}${deck.deckUrl ? `<a class="btn" href="https://${esc(deck.deckUrl)}" target="_blank" rel="noreferrer">Deck list ↗</a>` : ''}</div>
      ${mine ? (guest && deck.player !== group.me ? `<p class="hint">${esc(ownerOf)} doesn’t use the app, so everyone can change this deck.</p>` : '')
        : `<p class="hint">Only ${esc(ownerOf)} can change this deck.</p>`}

      <h3>Style</h3>
      <div class="card">${mix ? `${Decks.bar(mix)}<div class="legend">${ExampleGroup.STYLES.map(s => `<span><i style="background:var(--${s})"></i>${s[0].toUpperCase() + s.slice(1)} <b>${mix[s]}</b></span>`).join('')}</div>
        ${ExampleGroup.mainStyles(mix).length > 1 ? `<p class="hint">An exact tie: a hybrid of ${ExampleGroup.styleLabel(mix).toLowerCase()}.</p>` : ''}<div class="mini"></div>`
        : `<p class="none-yet">No style yet.${mine ? ' Without one, the deck isn’t on the map.' : ''}</p>${mine ? '<button class="btn" data-change="style">Add the style</button>' : ''}`}</div>

      <h3>Record</h3>
      <div class="card">${!record.games ? '<p class="none-yet">No games yet.</p>'
        : record.enough ? `<p class="big-number">${ExampleGroup.percent(record.rate)}</p><p class="hint">win rate at a table of 4 · ${record.wins} of ${record.games} games with its owner</p>`
          : `<p class="big-number">${record.wins} of ${record.games}</p><p class="hint">games with its owner. A percentage needs 5 games.</p>`}</div>

      <h3>Played by others</h3>
      <div class="card">${others.length ? others.map(o => `<p class="other"><span>${esc(ExampleGroup.playerName(group, o.player))}</span><b>${o.wins} of ${o.games}</b></p>`).join('')
        : '<p class="none-yet">Nobody else has played it.</p>'}</div>`)
    if (mix) DeckMap.draw(el.querySelector('.mini'), { decks: [deck], chosen: deck.id, names: false })
    el.querySelectorAll('[data-change]').forEach(b => b.onclick = () => DeckEdit.open(area, { deck, style: b.dataset.change === 'style', saved: result => {
      AreaKit.back(() => AreaKit.back(() => { changed(); if (result) open(area, id, { changed }); AreaKit.toast(result ? 'Saved' : 'Deleted') })) } }))
  }
  return { open }
})()
