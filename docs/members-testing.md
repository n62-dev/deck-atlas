# Testing the members update

How the members update (docs/members-design.md) is tested before Norman's group moves to it. Decided with Norman on 2026-12-20: four
layers, cheapest first, so the expensive ones meet only what is left. Nothing moves to the real group until all four are done and their
findings are fixed or knowingly accepted by Norman.

| Layer | Who | When | Catches |
|---|---|---|---|
| 1. Automated tests | the worker of each step | with M1–M6, on every push | broken rules, and later changes that break them again |
| 2. Attack review | one Opus agent | after M6, before M7 | holes in the design and the code that tests don't think of |
| 3. Emulator tester | Sonnet agents, one at a time | after the review's fixes | what a player meets: flows, back key, offline, killed browser |
| 4. Real phones | Norman, step by step | last, before the move | scanning, the YubiKey, the iPhone's home-screen app, the rehearsal |

## 1. Automated tests

Unit tests come with each step (M1–M5: crypto, replay, list, storage, connecting; random replay runs). M6 adds Playwright tests in `e2e/`
with two or three phones in one browser, made-up data only:

- joining by text with the check code, and a wrong check code that stops it;
- a phone that is not on the list: connected, ignored, gets nothing (no names, no data);
- removing a phone: the others get the new group secret, the removed phone's games and decks stay, it is a guest again;
- a phone that was away during a removal comes back and gets the new secret from the admin, or from a file;
- Fresh start and a restore from a snapshot, including a late edit from an offline phone made before the restore (the cutoff: it must not count);
- edits made while offline arrive when the phones meet again; the same records on every phone afterwards;
- the keys survive a real restart of the browser.

They run in CI on every push, so they keep holding after the move.

## 2. The attack review (Opus)

One Opus agent, once, after M6 is built and reviewed, before anything of M7 runs on real data. It gets this file, members-design.md
(sections 1–6), members-findings.md and the members diff (`git diff main...members`), and tries to break it, not to tidy it:

- forge or replay an edit, a list or a welcome; get a phone onto the list without the admin's phone key and a listed YubiKey;
- make two phones end with different records from the same edits (order, time, ties, merges, a Fresh start in between);
- get names or data out as an unlisted phone or a removed one; keep a removed phone in;
- slow or stop a phone (A10): big messages, many messages, bad signatures, many edits from one listed phone;
- the recovery code: offline guessing, a handover, a phone that is several lists behind;
- the suite number: a downgrade to an older suite.

It reports each hole with a way to show it (ideally a failing test), how bad it is, and a fix. Report only: the coordinator turns the
findings into fixes with Sonnet workers and asks Norman about anything that changes what users see or the security promise. A second short
Opus pass checks the fixes of the worst findings only.

## 3. The emulator tester

`docs/emulator-test.md`, area 8 "Members", against a build of the `members` branch (never the live app, never the real group). Joining is by
text there (emulators can't easily scan each other's codes); the QR scans are left to layer 4.

## 4. Real phones (Norman)

Only what the emulators can't do. The coordinator writes a numbered checklist (which device, which button, what you should see) and the
results come back with the phone-test Send button, not by hand:

1. fp6 and the iPhone: the app added to the home screen first, then the two QR scans both ways.
2. Admin signing with YubiKey A, then with YubiKey B (NFC on the fp6, past KeePassDX: "save another way").
3. Removing a phone and adding it again; a phone that was away comes back.
4. The Pi joining by text over the SSH tunnel, Norman comparing the check code on both screens.
5. **The rehearsal:** the whole move on made-up data (the moving script, a starting file, Start, both phones scan in, a game, a sync).

Then the move of the real group (M7): Norman runs the moving script himself and types the old key; no agent sees the key or the data.
