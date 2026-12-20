# Trials for the members plan (M0)

Made-up data only. Nothing here is part of the app, and `npm test` doesn't run it. The findings are in
[docs/members-findings.md](../../docs/members-findings.md).

| File | What it tries | How to run |
|---|---|---|
| `model.ts`, `model.test.ts` | the two rules for signed edits (judged on arrival, as the plan says; replayed in time order) in 2000 random group histories, each delivered in 20 random orders | `RUNS=2000 npx vitest run -c spikes/members/vitest.config.ts spikes/members/model.test.ts --silent=false` |
| `stories.test.ts` | the stories of owner-gap.md and a few more, in every order, under both rules | `npx vitest run -c spikes/members/vitest.config.ts spikes/members/stories.test.ts --silent=false` |
| `sizes.test.ts` | signatures per field, per edit and per record for 10 years of `madeUpGroup`, with 64- and 3309-byte signatures | `npx vitest run -c spikes/members/vitest.config.ts spikes/members/sizes.test.ts --silent=false` |
| `qr.test.ts` | the sizes of the two joining codes, and whether the repo's decoder reads them from a 640-pixel picture | `npx vitest run -c spikes/members/vitest.config.ts spikes/members/qr.test.ts --silent=false` |
| `phone/` | a page for real phones: keys that can't be exported, the passkey as signer, speed, the large code shown and scanned | `npx vite build spikes/members/phone --outDir <folder> --base ./`, then host `<folder>` on HTTPS |
| `browser.mjs` | that page in Playwright's Chromium with a virtual authenticator | `node spikes/members/browser.mjs <folder>` |
| `trystero/`, `trystero.mjs` | Trystero 0.27.0 with our own identity, a phone that isn't on the list, two rooms at once; through the repo's fake relay | `npx vite build spikes/members/trystero --outDir <folder> --base ./ && node spikes/members/trystero.mjs <folder>` |

The ML-DSA timings used `@noble/post-quantum` 0.8.0, installed outside the repo; nothing here needs it.
