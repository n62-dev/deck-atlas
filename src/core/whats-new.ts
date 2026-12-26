/**
 * What an update brought, for the window "What’s new" and the page in Settings › About. An entry only for what people at the table notice or look for, never for fixes (docs/ui-kit.md,
 * "News"); it is written in the release's own commit, and Norman reads it first. The long version is CHANGELOG.md.
 */
export interface NewsLine {
  text: string
  /** Where to find it. */
  where?: string
  /** Only on the admin's phone. */
  admin?: true
}

export interface News {
  /** The day of the release, like 2026-12-24: what a phone remembers as seen. */
  date: string
  lines: NewsLine[]
}

/** The newest first. */
export const NEWS: News[] = [
  {
    date: '2026-12-29',
    lines: [{ text: 'Count your speed and the Ring', where: 'At the table: in the player window' }],
  },
  {
    date: '2026-12-28',
    lines: [
      { text: 'Actions with one tap', where: 'At the table: tap a player’s name' },
      { text: 'Set, halve, double or swap life', where: 'In Actions' },
      { text: 'Take out an opponent, or draw one', where: 'In Actions' },
    ],
  },
  {
    date: '2026-12-27',
    lines: [
      { text: 'Star: beat the two players across from you', where: 'New game, for 5 players' },
      { text: 'Emperor: three against three, protect your emperor', where: 'New game, for 6 players' },
    ],
  },
  {
    date: '2026-12-26',
    lines: [
      { text: 'Archenemy: one against all the others', where: 'New game, for 4 to 6 players' },
      { text: 'Schemes for the archenemy', where: 'At the table: the orb where Planechase is' },
      { text: 'Only Free-for-all counts in the ranking', where: 'Other games: on a player’s or deck’s page' },
    ],
  },
  {
    date: '2026-12-25',
    lines: [
      { text: 'Ping: every opponent loses 1 life', where: 'At the table: tap the heart orb' },
      { text: 'Ping for more, or drain', where: 'At the table: hold the heart orb' },
    ],
  },
  {
    date: '2026-12-24',
    lines: [
      { text: 'Blue border on the active player', where: 'Settings › Battlefield' },
      { text: 'Actions, with “Can’t lose”', where: 'At the table: small field on your tile' },
      { text: 'Favourite decks stay on top', where: 'Atlas › a deck › the star' },
      { text: 'New gravestones: trampled, burned, drained, devoured' },
      { text: 'Change a game’s decks', where: 'Chronicle › a game › the pen', admin: true },
      { text: 'Add a game by hand', where: 'Chronicle › Games › +', admin: true },
      { text: 'Removed devices have moved', where: 'Settings › your group › Admin › Devices', admin: true },
    ],
  },
]

/** An entry's lines for this phone. */
export const linesFor = (entry: News, admin: boolean): NewsLine[] => entry.lines.filter(line => admin || !line.admin)

/** What the window shows on a phone that has seen the entry of the day `seen`: the newest entry's lines, or null. Older entries it missed are on the page only. */
export function unseenNews(seen: string | null, admin: boolean, news: News[] = NEWS): NewsLine[] | null {
  const newest = news.at(0)
  if (!newest || (seen !== null && seen >= newest.date)) return null
  const lines = linesFor(newest, admin)
  return lines.length ? lines : null
}
