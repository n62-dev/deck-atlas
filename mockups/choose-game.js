// The window between the atlas and the table: game mode and number of players. One light on the device for every seat, where it is at the table.
const MODES = { ffa: ['Free-for-all', [3, 4, 5, 6]], duel: ['Duel', [2]], '2hg': ['Two-Headed Giant', [4]] }
const game = { type: 'ffa', count: 4, bonus: true }

/** Angles of the seats round the device, clockwise from the top, as the tiles lie on the table. */
const seatAngles = count => ({ 2: [90, 270], 3: [60, 180, 300], 4: [45, 135, 225, 315], 5: [45, 110, 180, 250, 315], 6: [40, 90, 140, 220, 270, 320] })[count]

function chooseHtml() {
  return `<h2>New game</h2>
    <div class="modes">${Object.entries(MODES).map(([key, [label]]) => `<button class="item" data-mode="${key}">${label}</button>`).join('')}</div>
    <h3>Players</h3><div class="counts">${[2, 3, 4, 5, 6].map(n => `<button class="item" data-players="${n}">${n}</button>`).join('')}</div>
    <button class="check" id="balance"><i></i><span>Turn order balance<small>3rd player scries, last player gets one mana</small></span></button>
    <div class="row"><button class="item" id="not-now">Back</button><button class="start" id="to-table">To the table</button></div>`
}
function showChoice() {
  const $all = selector => document.querySelectorAll(selector)
  for (const b of $all('[data-mode]')) b.setAttribute('aria-pressed', b.dataset.mode === game.type)
  for (const b of $all('[data-players]')) b.setAttribute('aria-pressed', Number(b.dataset.players) === game.count)
  const balance = document.querySelector('#balance')
  balance.setAttribute('aria-pressed', game.bonus); balance.disabled = game.type !== 'ffa'
  const angles = seatAngles(game.count)
  $all('#map .seat-light').forEach((el, i) => {
    el.classList.toggle('on', i < game.count)
    if (i < game.count) el.style.setProperty('--a', `${angles[i]}deg`)
    el.classList.toggle('other', game.type === '2hg' && angles[i] > 180)
  })
}
/** The mode limits the players and the other way round: picking one corrects the other. */
function chooseMode(type) { game.type = type; if (!MODES[type][1].includes(game.count)) game.count = MODES[type][1].includes(4) ? 4 : MODES[type][1][0]; showChoice() }
function choosePlayers(count) { game.count = count; if (!MODES[game.type][1].includes(count)) game.type = count === 2 ? 'duel' : 'ffa'; showChoice() }
