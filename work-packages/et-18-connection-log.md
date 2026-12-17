# et-18: a connection log for the hotspot tests and the trial move

**Norman, 2026-12-17:** tomorrow evening the group tries a trial move with the real data at a friend's place without Wi-Fi, most likely
over Norman's phone hotspot. The old page stays the record. Tonight Norman tests the hotspot at home (iPhone and Fairphone, each as
provider and as guest). **He wants a log, so the coordinator sees exactly what happened between the phones.** What is known about the
hotspot: "Hotspot test, 2026-12-16" in `docs/data-and-sync.md` (fails when the provider's browser was open before the hotspot started; an
iPhone never tested). This must be live tonight, so keep it small.

**Easy to remove later (Norman):** the log may go again once sharing is settled. Keep it in one file plus one small Settings
component, with one-line calls elsewhere, so removing it is deleting those and the calls. Say in the doc section how to remove it.

## What to build

1. **The log** (`src/sync/log.ts` or similar): a list of lines `HH:MM:SS.mmm event details`, kept on the phone across reloads
   (localStorage, the newest ~500 lines; the browser being restarted is part of what is tested). One log per phone, not shared.
2. **What it records**, from `src/sync/connection.ts`, `src/features/settings/SameWifi.svelte` and the app start:
   - App start: the app's version or build (commit hash if the build has it), browser and OS in short (user agent), installed or in a tab
     (`display-mode: standalone`), `navigator.onLine`, `navigator.connection?.type` where the browser has it.
   - `online` / `offline` events, the page hidden or shown again (`visibilitychange`).
   - Joining the room and leaving it; each Nostr relay's socket opening, closing or failing if Trystero shows it (`getRelaySockets()` in
     0.27, check), a phone joining and leaving (its peer id cut to 4 characters), the number of phones.
   - The sync: list sent and received (number of ids), records sent and received (numbers per piece and in total), the wait for a list
     running out (`WAIT_FOR_LIST`), `onProblem`, every error Trystero or WebRTC reports (peer connect failed, ICE state changes if
     reachable without much code).
   - If it is simple: for a connected phone, the kind of connection that won (`getStats`: the selected candidate pair's local and remote
     **type** only: host, srflx, prflx, relay). This is what tells a hotspot problem apart.
3. **Never in the log:** the key, the room name or anything derived from it, names, decks, games or any record content, IP addresses or
   ports (only candidate types). A unit test checks that a log written during a sync with a made-up key and made-up group holds none of
   them.
4. **In Settings,** under sharing over the same Wi-Fi, small and quiet (tx-1: little text): "Connection log" with **Copy** and **Send**
   (the share sheet, as `send-file.ts` does; a `.txt`), and **Clear**. No reading view needed; at most the line count.

## Tests and done

- Unit tests for the log (keeps the newest lines, survives a reload, the redaction test above).
- e2e: two simulated phones on the same made-up group connect (as `e2e/wifi.spec.ts` does); the log on each holds the join, the list and
  the record counts; Copy puts it on the clipboard. Keep `e2e/touch.spec.ts`, `src/ui/press.test.ts` and the et-12 tap-target spec passing.
- A short section "Connection log (et-18)" in `docs/data-and-sync.md`: what it records, what it never records, how Norman passes it on.
- Done: npm test, check, build, Chromium e2e; one commit; row 42 marked done in `README.md`; this file deleted.
- Phone check for Norman: Settings, search for phones, then Connection log, Copy: paste it in a note; it shows the start, the relays,
  the other phone joining and the counts, and no names or key.
