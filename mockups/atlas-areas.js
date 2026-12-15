// Stand-ins for the three other areas, so there is something to go to. Their own mockups come with steps 6 and 7.
const icon = paths => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`
const AREAS = {
  atlas: { label: 'Atlas', hint: 'Decks', icon: icon('<path d="M9 4 3 6.500v13.500l6-2.500 6 2.500 6-2.500V4l-6 2.500zM9 4v13.500M15 6.500V20"/>') },
  battlefield: { label: 'Battlefield', hint: 'Start a game', icon: icon('<path d="M4 4l11 11M20 4 9 15M13 17l4-4M11 17l-4-4M16 16l4 4M8 16l-4 4"/>') },
  chronicle: { label: 'Chronicle', hint: 'Past games', icon: icon('<path d="M12 7C9 5 6 5 3 6v13c3-1 6-1 9 1 3-2 6-2 9-1V6c-3-1-6-1-9 1zM12 7v13"/>') },
  settings: { label: 'Settings', hint: 'Your group', icon: icon('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>') },
}
const DECKS = [['Krenko, Mob Boss', 'Wren', 'Aggro', '7 of 16'], ['Atraxa, Praetors’ Voice', 'Wren', 'Midrange', '3 of 9'], ['Thrasios + Tymna', 'Tobin', 'Combo', '5 of 12'], ['Meren of Clan Nel Toth', 'Tobin', 'Midrange', '2 of 8'], ['Edgar Markov', 'Isolde', 'Aggro', '6 of 14'], ['Talrand, Sky Summoner', 'Isolde', 'Control', '1 of 6'], ['The Ur-Dragon', 'Caspian', 'Midrange', '4 of 13'], ['Zada, Hedron Grinder', 'Caspian', 'Combo', '2 of 5'], ['Muldrotha, the Gravetide', 'Odette', 'Control', '3 of 11'], ['Yuriko, the Tiger’s Shadow', 'Fenn', 'Aggro', '4 of 10']]
const RANKING = [['Wren', '40%', '10 of 25'], ['Isolde', '31%', '7 of 20'], ['Tobin', '28%', '7 of 20'], ['Caspian', '24%', '6 of 18'], ['Odette', '19%', '3 of 11'], ['Fenn', '15%', '4 of 10']]
const CONTENT = {
  atlas: () => `<h1>Decks</h1><ul>${DECKS.map(([deck, who, style, record]) => `<li><b>${deck}</b><span>${record}</span><small>${who}, ${style.toLowerCase()}</small></li>`).join('')}</ul>`,
  chronicle: () => `<h1>Ranking</h1><p>Win rate at a table of 4</p><ul class="ranked">${RANKING.map(([who, rate, record], i) => `<li><i>${i + 1}</i><b>${who}</b><span>${rate}</span><small>${record}</small></li>`).join('')}</ul>`,
  settings: () => `<h1>Settings</h1>${looksHtml(['home', 'amoled'])}<p class="note">With protection on, the game table turns black, numbers wander slowly and whatever nobody needs is hidden. Nothing is dimmed.</p>`,
}
