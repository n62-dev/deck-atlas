# Deck Atlas app

**A**tlas, **B**attlefield, **C**hronicle. It will live at `atlas.n62.dev`, served by GitHub Pages.

An installable web app for a Commander group: a life counter that records your games, your group's decks, and the
statistics that follow. No accounts and no server that holds data: phones in a group share by sending a
file, and later also directly on the same Wi-Fi.

**Status: early.** The life counter works, and a group can share by file. Decks and recorded games have no screens yet. The road ahead is in [PLAN.md](PLAN.md), the data design in
[docs/data-and-sync.md](docs/data-and-sync.md), and tasks for later in [BACKLOG.md](BACKLOG.md).

## Run it

Needs Node 24 (see `.nvmrc`). Node 22 also worked, with a warning.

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
gives access to its updates. Card data and art come from [Scryfall](https://scryfall.com).
