// The deck page: style, bracket, record, who else played it, link. Only whoever may change the deck sees "Change".
const DeckPage = (() => {
  const { esc } = AreaKit

  function open(area, id, { changed }) {
    const group = ExampleGroup.current(), deck = group.decks.find(d => d.id === id), ownerOf = ExampleGroup.playerName(group, deck.player)
    const mine = ExampleGroup.mayEdit(group, deck)
    const record = ExampleGroup.deckRecord(group, deck), others = ExampleGroup.playedByOthers(group, deck)
    const both = [deck.commander, deck.secondCommander].filter(Boolean).join(' + ')
    const mix = ExampleGroup.mixShares(deck.mix)
    const el = AreaKit.openSub(area, ExampleGroup.deckName(deck), `
      <div class="banner">${Decks.art(deck)}</div>
      ${both !== ExampleGroup.deckName(deck) ? `<p class="full">${esc(both)}</p>` : ''}
      <p class="owner"><b>${esc(ownerOf)}</b>’s deck${deck.bracket ? ` · Bracket ${deck.bracket}` : ''}</p>
      <div class="card-actions">${mine ? '<button class="btn" data-change>Change the deck</button>' : ''}${deck.deckUrl ? `<a class="btn" href="https://${esc(deck.deckUrl)}" target="_blank" rel="noreferrer">Deck list ↗</a>` : ''}</div>

      <h3>Style</h3>
      <div class="card">${mix ? `${Decks.bar(mix)}<div class="legend">${ExampleGroup.STYLES.map(s => `<span><i style="background:var(--${s})"></i>${s[0].toUpperCase() + s.slice(1)} <b>${mix[s]}</b></span>`).join('')}</div>
        <div class="mini"></div>`
        : `<p class="none-yet">No style yet.</p>${mine ? '<button class="btn" data-change="style">Add the style</button>' : ''}`}</div>

      <h3>Record</h3>
      <div class="card">${!record.games ? '<p class="none-yet">No games yet.</p>'
        : record.enough ? `<p class="big-number">${ExampleGroup.percent(record.rate)}</p><p class="hint">${record.wins} of ${record.games} games</p>`
          : `<p class="big-number">${record.wins} of ${record.games}</p><p class="hint">games</p>`}</div>

      <h3>Played by others</h3>
      <div class="card">${others.length ? others.map(o => `<p class="other"><span>${esc(ExampleGroup.playerName(group, o.player))}</span><b>${o.wins} of ${o.games}</b></p>`).join('')
        : '<p class="none-yet">Nobody else has played it.</p>'}</div>`)
    if (mix) DeckMap.draw(el.querySelector('.mini'), { decks: [deck], chosen: deck.id, names: false })
    el.querySelectorAll('[data-change]').forEach(b => b.onclick = () => DeckEdit.open(area, { deck, style: b.dataset.change === 'style', saved: result => {
      AreaKit.back(() => AreaKit.back(() => { changed(); if (result) open(area, id, { changed }); AreaKit.toast(result ? 'Saved' : 'Deleted') })) } }))
  }
  return { open }
})()
