# et-21: a mockup of home's new look, for Norman to choose from

**Norman, 2026-12-17 (evening):** feedback on home (`src/ui/Home.svelte`, `HomeCore.svelte`, `Device.svelte`, `HomeTitle.svelte`,
`ring-orb.css`, `orbs.ts`, `flight.ts`, `TypeOrbs.svelte`, `WayBack.svelte`). The visual choices are made from a mockup with options,
**not built in the app yet**: this package makes only the mockup. A later package (et-22) builds what Norman picks.

## What Norman asked for and decided

1. **Sockets:** when an orb leaves its place (the portals pulling into the device while choosing a game, any orb that moves away), its
   spot is empty today: the 12 px grey stub (`.beam`) fades out. Wanted: the connection piece (beam) runs to the **centre of the orb's
   place** and ends in a **small filled grey circle** (the beam's grey) as a holder the orb sits in. It must hold **everywhere an orb sits
   on a ring** (home's portals, the new-game window's type orbs, the way-back orb, the table's device orbs if they have places), work with
   every movement and never fight another animation. Show it at rest (orb in place, socket under it) and with the orb away.
2. **Background** for home only: dark grey with faint blue lines, **moving very slowly** (Norman); still with Reduce motion and with
   burn-in protection, never on the game table, CSS only (little battery). Show 3-4 variants: lines flowing away from the orbs, lines
   along the screen's edges, and one more of your own; each still and moving.
3. **The title "Deck Atlas"** in a nice font, sans serif or fantasy-themed, only the title (maybe other "Deck Atlas" mentions). Show 5-6
   candidates, **open licence (OFL) only, self-hosted** (the app has no outside requests; the security policy is a tag in `index.html`).
   Avoid anything that imitates Wizards' own fonts or logo (`docs/fan-content.md`).
4. **The device's outer ring** gets one more detail, e.g. whitish grooves; show 3-4 variants.
5. **Two-Headed Giant's seat lights** (`.seat-light.other`, grey today) become **all blue** (decided). Norman worried the ring detail
   collides with the seat lights: show each ring variant with the seat lights of a 4-player and a Two-Headed Giant game, and say which
   collide.
6. **Layout (decided):** Settings at the top, Atlas and Chronicle at the bottom (used more often, easier to reach). Show Atlas left /
   Chronicle right and the swap.
7. **Easing:** today a spring, `--spring: cubic-bezier(0.3, 1.5, 0.5, 1)` (full speed at once, overshoot). Norman, an engineer, wants a
   raised cosine `(1 − cos πt)/2` (≈ `cubic-bezier(0.37, 0, 0.63, 1)`), **with a tiny settle at the end** (a very small overshoot) as his
   choice, **mockup first**: show the same moves (a portal pulling in and coming out, an orb flying) side by side in three curves, today's
   spring, pure raised cosine, raised cosine with a tiny settle (CSS `linear()` easing is fine for the settle; give the exact values),
   each with a replay button and the same duration.
8. (Decided, not in the mockup) 10 taps on "Deck Atlas" opens a credits roll with only the credits; built in et-22.

## The mockup

- `mockups/home-look.html` (+ its css/js and `mockups/fonts/` with the font files and their OFL licence texts). Check `git status` of
  `mockups/` first: another session may have files open there.
- Faithful to the real home: copy the real CSS/geometry (412x915 phone frames, the real device, orbs, names, beams, the way back), not a
  sketch. Several phone frames per row, each option labelled with a short id (e.g. F1-F6, B1-B4, R1-R4, S1-S3, E1-E3, L1-L2), so Norman
  can answer "F3, B2, R1, S2, E3, L1".
- Opens from the file in a desktop browser, no server, no outside requests (fonts as local files). One section per question, in the order
  above, with one line each saying what it is and any pitfall (collision, readability, battery).
- Pitfalls to think through and write at the end of the page for et-22: z-order (sockets under orbs and names, never catching taps),
  the beam visible through a translucent orb, the portals' pull-in and the type orbs coming out at the same places, seat lights, landscape
  home (`--a1` 100°), `fit-map.ts` shrinking at 200 %, Reduce motion, burn-in protection, the 48 px tap areas (et-12).
- Done: the page renders every option (check with Playwright screenshots into a scratch folder, then delete them); one commit with the
  mockup files; row 45 marked done in `README.md` with "left: Norman picks"; this file deleted. No app code changes.
