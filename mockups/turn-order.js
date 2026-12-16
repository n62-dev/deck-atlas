// Who plays when, and turn order balance. Used by the start screen and the game table.
/** How many turns after the first player someone plays: 0 is first. `dir` is 1 for clockwise, -1 the other way. */
const turnPosition = (i, first, dir, count) => (((i - first) * dir) % count + count) % count
const ordinal = n => `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n] ?? 'th'}`
/** What a tile says about its place in the order, on the start screen and at the table alike. */
const placeLabel = (position, short = false) => position === 0 ? (short ? '1st' : 'goes first') : ordinal(position + 1)
/** House rule: the third player scries 1 on their first turn, the last one has one mana of any colour, once per
 *  game. With 3 players there is only the scry. */
const bonusFor = (position, count) => count < 3 ? [] : [position === 2 && 'scry', count > 3 && position === count - 1 && 'mana'].filter(Boolean)
const hasBonus = game => !!game.bonus && game.type === 'ffa'
