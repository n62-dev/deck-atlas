// The four areas: icons, names and the real screens. Atlas is in decks.js; Chronicle and Settings are still stand-ins here until their mockups are approved.
const MOUNT = {}      // each real area registers itself here: MOUNT.atlas = mount function
const icon = paths => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`
const AREAS = {
  atlas: { label: 'Atlas', hint: 'Decks', icon: icon('<path d="M9 4 3 6.500v13.500l6-2.500 6 2.500 6-2.500V4l-6 2.500zM9 4v13.500M15 6.500V20"/>') },
  battlefield: { label: 'Battlefield', hint: 'Start a game', icon: icon('<path d="M4 4l11 11M20 4 9 15M13 17l4-4M11 17l-4-4M16 16l4 4M8 16l-4 4"/>') },
  chronicle: { label: 'Chronicle', hint: 'Past games', icon: icon('<path d="M12 7C9 5 6 5 3 6v13c3-1 6-1 9 1 3-2 6-2 9-1V6c-3-1-6-1-9 1zM12 7v13"/>') },
  settings: { label: 'Settings', hint: 'Your group', icon: icon('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>') },
}
const RANKING = [['Wren', '40%', '10 of 25'], ['Isolde', '31%', '7 of 20'], ['Tobin', '28%', '7 of 20'], ['Caspian', '24%', '6 of 18'], ['Odette', '19%', '3 of 11'], ['Fenn', '15%', '4 of 10']]
const CONTENT = {
  chronicle: () => `<h1>Ranking</h1><p>Win rate at a table of 4</p><ul class="ranked">${RANKING.map(([who, rate, record], i) => `<li><i>${i + 1}</i><b>${who}</b><span>${rate}</span><small>${record}</small></li>`).join('')}</ul>`,
  settings: () => `<h1>Settings</h1>${looksHtml(['home', 'amoled'])}<p class="note">With protection on, the game table turns black, numbers wander slowly and whatever nobody needs is hidden. Nothing is dimmed.</p>`,
}
