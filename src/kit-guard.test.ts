import { expect, it } from 'vitest'

/**
 * Keeps the screens on the design kit (docs/ui-kit.md): a colour, corner or font size that isn't in it fails here. Use a kit piece first; if nothing fits, a new piece is proposed
 * to Norman with its rules before it is built. The table, its windows and home's device have their own scale and are not looked at.
 */
const files = import.meta.glob<string>(['./**/*.svelte', './**/*.css'], { query: '?raw', import: 'default', eager: true })
const OWN_SCALE = /^\.\/(features\/battlefield\/|ui\/(Home|Device|Orb|Sockets|SeatLights|TypeOrbs|WayBack|CreditsRoll|ring-orb))/

const COLOURS = ['#08090c', '#000', '#212429', '#31353b', '#3a3e45', '#f1f2f4', '#a3a8b0', '#86d0ee', '#0b1b22', '#b4231f', '#fff', '#7fd0f0', '#4cc27a']
const CORNERS = ['0', '2px', '11px', '14px', '18px', '50%', '99px', '999px', 'inherit']
const SIZES = ['12px', '13px', '14px', '15px', '16px', '17px', '20px', '0.75rem', '0.8125rem', '0.875rem', '0.9375rem', '1rem', '1.25rem', 'inherit']

/** One-off values from before this test (2026-12-24), to be sorted when their screen is worked on. Take a line out when its value is gone; don't add one without Norman's OK. */
const KNOWN: Record<string, string[]> = {
  './features/atlas/AtlasHead.svelte': ['size 1.875rem'],
  './features/atlas/DeckMap.svelte': ['#16181b', '#c3c8d0'],
  './features/atlas/DeckPage.svelte': ['#4a4f57', 'size 38px'],
  './features/atlas/DeckPageStyle.svelte': ['corner 4px'],
  './features/atlas/DeckRow.svelte': ['#4a4f57', 'corner 12px', 'corner 16px'],
  './features/atlas/DeckStyle.svelte': ['size 24px'],
  './features/atlas/DeletedDeckActions.svelte': ['#ff7b72'],
  './features/atlas/MapCard.svelte': ['#0009', '#4a4f57', '#5a5f67', 'corner 12px', 'corner 16px', 'corner 9px'],
  './features/atlas/MapGround.svelte': ['#5b6069', 'size 11px'],
  './features/atlas/OwnerSwitch.svelte': ['#000a', '#ff7b72', 'corner 10px', 'corner 12px', 'corner 16px'],
  './features/chronicle/Chronicle.svelte': ['size 1.875rem'],
  './features/chronicle/GameNotes.svelte': ['#ff7b72'],
  './features/chronicle/GamePage.svelte': ['size 26px'],
  './features/chronicle/PlayerPage.svelte': ['size 24px', 'size 38px'],
  './features/chronicle/RankRow.svelte': ['#4a4f57', 'corner 9px', 'size 18px'],
  './features/settings/AddGroup.svelte': ['corner 0.75rem'],
  './features/settings/People.svelte': ['#4cc27a2e', '#5b6068', '#86d0ee22'],
  './features/settings/QrCode.svelte': ['#0b0d10'],
  './ui/CommanderArt.svelte': ['size 46cqmin'],
  './ui/Help.svelte': ['corner 1.25rem'],
  './ui/Message.svelte': ['#0008'],
}

function strays(text: string): string[] {
  // Comments and markup may name colours; only the styles count.
  const css = text.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '')
  const styles = css.includes('<script') || css.includes('<style') ? [...css.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(match => match[1]).join('\n') : css
  const values = (pattern: RegExp) => [...styles.matchAll(pattern)].map(match => match[1].trim().toLowerCase())
  const off = [
    ...values(/(#[0-9a-f]{3,8})\b(?=[^{}]*[;}])/gi).filter(colour => !COLOURS.includes(colour)),
    ...values(/border-radius:\s*([^;}]+)/g).filter(corner => !corner.startsWith('var(') && !CORNERS.includes(corner)).map(corner => `corner ${corner}`),
    ...values(/font-size:\s*([^;}]+)/g).filter(size => !size.startsWith('var(') && !SIZES.includes(size)).map(size => `size ${size}`),
  ]
  return [...new Set(off)].sort()
}

it('finds what is not in the kit', () => {
  expect(strays('/* #123456 */ .a { color: #123456; border-radius: 7px; font-size: 14px }')).toEqual(['#123456', 'corner 7px'])
  expect(strays('<script>const a = "#123456"</script><style>.a { font-size: 19px; }</style>')).toEqual(['size 19px'])
})

it('every screen keeps to the colours, corners and font sizes of the kit', () => {
  expect(Object.keys(files).length).toBeGreaterThan(100)
  const found = Object.fromEntries(Object.entries(files).filter(([file]) => !OWN_SCALE.test(file)).map(([file, text]) => [file, strays(text)]).filter(([, off]) => off.length))
  expect(found).toEqual(KNOWN)
})
