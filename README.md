# Deck Atlas: a local-first record of a Commander playgroup

## Abstract

Deck Atlas is an installable web app for one Magic: The Gathering Commander group. It counts life at the table, records each game, keeps
the group's decks, and derives statistics from the recorded games. All data stays on the players' phones; phones exchange it by file or
directly over Wi-Fi, the same or another. The app runs at [atlas.n62.dev](https://atlas.n62.dev).

## 1. Purpose

A playgroup's history is usually kept by hand or not at all. Deck Atlas records it as a side effect of counting life, so that win rates
per player and per deck need no extra work.

## 2. Design

- **Areas.** Battlefield (the life counter and game record), Atlas (the decks), Chronicle (rankings and past games), Settings.
- **Storage.** One IndexedDB database per group, several groups per phone. No accounts.
- **Sharing.** A group's phones merge their data by file or over Wi-Fi (WebRTC), also between different Wi-Fis. No server holds or forwards group data.
- **Statistics.** Win rates are weighted to a table of four, so that games at other table sizes count fairly. A place needs five games.
- **Stack.** TypeScript, Svelte 5, Vite, Dexie, Trystero.

Details: [PLAN.md](PLAN.md), [docs/data-and-sync.md](docs/data-and-sync.md), and the design documents in [docs/](docs/).

## 3. Data and privacy

| Party | Sees | Never sees |
|---|---|---|
| Public Nostr relays (listed in [src/sync/connection.ts](src/sync/connection.ts)) | IP address, encrypted connection setup | group data |
| Cloudflare STUN | IP address | group data |
| Scryfall | card searches | group data |
| GitHub Pages | IP address, that the app was loaded | group data |

A phone that is not in a group contacts no relay. Data between phones is encrypted end to end.

## 4. Build and test

Requires Node 24 (`.nvmrc`).

```bash
npm ci
npm run dev          # development server
npm test             # unit tests
npm run check        # types
npm run test:e2e     # browser tests, Android and iPhone (first: npm run test:e2e:install)
```

Every push to `main` runs all tests in CI; a green run is published to GitHub Pages.

## 5. Licence and credits

AGPL-3.0-or-later ([LICENSE](LICENSE)); versions up to 2026-12-18 were MIT. The life counter started from
[forty-life](https://github.com/slicedearth/forty-life) by slicedearth; QR codes use [qr](https://github.com/paulmillr/qr) by Paul Miller;
both MIT, with their notices in [LICENSE](LICENSE). Card data and art: [Scryfall](https://scryfall.com), fetched at run time, never stored
in this repository. Title font: [STIX Two Math](https://github.com/stipub/stixfonts), SIL Open Font License 1.1. Logo: drawn by Norman in Affinity.

Deck Atlas is unofficial Fan Content permitted under the [Fan Content Policy](https://company.wizards.com/en/legal/fancontentpolicy). Not
approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.
