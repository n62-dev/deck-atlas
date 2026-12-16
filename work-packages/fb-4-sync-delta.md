# Sharing sends only what's missing (Norman, 2026-12-16)

From `docs/scaling-review.md` (finding 8 and its decision): today Wi-Fi sharing sends everything to every phone at every connect, and a
group plays about 150 games a year. Norman decided to change it now.

- First add a measurement: a test (or tool) with 1000 and 2000 made-up games that measures what a connect sends and how long the
  table pauses. Keep it, so later changes can be compared.
- Then: on connect, phones exchange a list of ids with their edit times first, and send only what the other phone lacks or has older.
  Merging stays exactly as it is (`docs/data-and-sync.md`): this only changes what is sent, not what is kept.
- Phones on an older app version must still be able to share with a newer one (they send and expect everything): say how the newer
  phone recognises them and falls back.
- Files and backups stay whole.
- Read `docs/data-and-sync.md` and `src/sync/` first; update the doc. Use only made-up data.
Report the numbers before and after, and what Norman should try with two phones.
