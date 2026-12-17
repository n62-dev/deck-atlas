import type { Received } from '../../db/receive'

/** What opening a file brought, in words. */
export function summaryOf({ added, changed, unreadable }: Received): string {
  const parts = [
    ...sentence('New', added),
    ...sentence('Changed', changed),
    ...(unreadable ? [`${unreadable} ${unreadable === 1 ? 'entry' : 'entries'} couldn’t be read. Update the app, then open the file again.`] : []),
  ]
  return parts.join(' ') || 'Nothing new. You already had everything.'
}

function sentence(title: string, counts: Received['added']): string[] {
  const name = counts.group ? 'the group’s name' : ''
  const words = [count(counts.games, 'game'), count(counts.decks, 'deck'), count(counts.players, 'player'), name].filter(Boolean)
  return words.length ? [`${title}: ${words.join(', ')}.`] : []
}

function count(number: number, word: string): string {
  return number ? `${number} ${word}${number === 1 ? '' : 's'}` : ''
}
