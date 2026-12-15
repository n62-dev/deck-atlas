// Mockup 6: the gravestone on the tile of a player who is out: what did it, and a line of flavour text.
Object.assign(ICONS, {
  heart: svg('<path d="M12 20 4.500 12.500a4.800 4.800 0 0 1 7.500-6 4.800 4.800 0 0 1 7.500 6zM12 6.500l-2 4 4 2-2 4"/>'),
  swords: svg('<path d="M4 4l11 11M20 4 9 15M13 17l4-4M11 17l-4-4M16 16l4 4M8 16l-4 4"/>'),
  flag: svg('<path d="M6 21V4c4-2 7 2 12 0v9c-5 2-8-2-12 0"/>'),
  book: svg('<path d="M12 7C9 5 6 5 3 6v13c3-1 6-1 9 1 3-2 6-2 9-1V6c-3-1-6-1-9 1zM12 7v13"/>'),
  card: svg('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="m12 8 1.200 2.800L16 12l-2.800 1.200L12 16l-1.200-2.800L8 12l2.800-1.200z"/>'),
})
// Placeholder lines. The real ones come from gravestone-texts.md.
const CAUSES = {
  life: { icon: 'heart', lines: ['Life was a resource. It ran out.', 'Every planeswalker walks home eventually.'] },
  commander: { icon: 'swords', lines: ['Slain by a legend, which is at least a story.', 'Blocked everyone except the one who mattered.'] },
  poison: { icon: 'poison', lines: ['Phyrexia is patient.', 'The oil found a way in.'] },
  library: { icon: 'book', lines: ['Read every book. There was no sequel.', 'The archive has closed for good.'] },
  gaveUp: { icon: 'flag', lines: ['Left for a quieter plane.', 'Chose the next game.'] },
  card: { icon: 'card', lines: ['Read the card. It explained everything.', 'It resolved, to some regret.'] },
  other: { icon: 'out', lines: ['Nobody is quite sure what happened.'] },
}
const causeOf = how => CAUSES[/life/.test(how) ? 'life' : /commander/.test(how) ? 'commander' : /poison/.test(how) ? 'poison'
  : { 'empty library': 'library', 'gave up': 'gaveUp', 'card effect': 'card' }[how] ?? 'other']
const graveHtml = `<div class="gone"><div class="stone"></div><div class="epitaph"><strong></strong><p></p><button>Back in</button></div></div>`
function showGrave(el, s) {
  const cause = causeOf(s.out.how), line = cause.lines[(s.out.order + Math.floor(startedAt / 1000)) % cause.lines.length]
  el.querySelector('.stone').innerHTML = `${ICONS[cause.icon]}<b>${esc(s.name)}</b><small>turn ${s.out.turn}</small>`
  el.querySelector('.epitaph strong').textContent = label(s.out.how)
  el.querySelector('.epitaph p').textContent = line
}
