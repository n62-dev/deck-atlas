# Deck Atlas app

**A**tlas, **B**attlefield, **C**hronicle. It lives at [atlas.n62.dev](https://atlas.n62.dev), served by GitHub Pages.

An installable web app for a Commander group: a life counter that records your games, your group's decks, and the
statistics that follow. No accounts and no server that holds data: phones in a group share by sending a
file, or directly on the same Wi-Fi.

**Status: early.** The life counter works and records a game to the end, and a group can share by file and over Wi-Fi. Atlas, with the group's decks, is built; Chronicle, with the list of games and the standings, is not yet. The road ahead is in [PLAN.md](PLAN.md), the data design in
[docs/data-and-sync.md](docs/data-and-sync.md), and tasks for later in [BACKLOG.md](BACKLOG.md).

## What others can see

- **The relays.** To find each other on the same Wi-Fi, phones in a group use [Trystero](https://github.com/dmotz/trystero) over six public Nostr
  relays run by others; they are listed in [src/sync/connection.ts](src/sync/connection.ts). Relays see your IP address and encrypted messages about
  how to connect, but no group data. That goes directly from phone to phone, encrypted. A phone that isn't in a group doesn't contact them.
- **Cloudflare's STUN server** tells each phone its address as others see it, because browsers hide the address in the Wi-Fi. It sees your IP
  address, but nothing of your group.
- **Scryfall** sees which cards you search for.
- **GitHub Pages** delivers the app and never gets any group data.

## Run it

Needs Node 24 (see `.nvmrc`), which CI and the deploy use. Node 22 also works, with a warning about `engines`; its npm 10 crashes on
`npm audit fix` and `npm update`, where `npx npm@11 …` works.

```bash
npm ci
npm run dev       # development
npm run build     # production version in dist/
npm run preview   # serve dist/
```

| Command | Checks |
|---|---|
| `npm test` | rules, storage and security tests |
| `npm run check` | types and Svelte |
| `npm run test:e2e` | simulated Android and iPhone browsers (first `npm run test:e2e:install`) |

GitHub runs all of them, plus a security check of the packages, on every push to `main`. If they pass, it publishes the
app to GitHub Pages.

### On your own phone
Phones need HTTPS for offline use and for keeping the screen awake. With Tailscale on both devices: `npm run build`, serve
`dist/` on port 4173 with `python3 -m http.server 4173 --bind 127.0.0.1 --directory dist`, then `tailscale serve --bg 4173`.
`tailscale serve reset` stops sharing it.

## Credits

The life counter started from [forty-life](https://github.com/slicedearth/forty-life) by slicedearth, MIT licence (see
[LICENSE](LICENSE)). Its history is kept here; `git remote add upstream https://github.com/slicedearth/forty-life.git`
gives access to its updates. Card data and art come from [Scryfall](https://scryfall.com). The title on home is set in
[STIX Two Math](https://github.com/stipub/stixfonts) by the STIX Fonts Project, SIL Open Font License 1.1 (`public/fonts/`, cut down to
Latin letters, with its licence).

Deck Atlas is unofficial Fan Content permitted under the [Fan Content Policy](https://company.wizards.com/en/legal/fancontentpolicy). Not
approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.

Card names and card art belong to Wizards of the Coast and aren't covered by the MIT licence, which covers only this code. No card data or
art is kept in this repository; the app fetches it from Scryfall.
