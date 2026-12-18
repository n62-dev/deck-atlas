# et-34: Polish, first round (from the audit, mockups/polish-audit.html)

Norman (2026-12-18, going to bed): "use good default decisions (the recommended ones) … then we can start the polish". The audit
(et-23) found 15 proposals; this round takes the cheap-and-big ones that don't touch the table (et-33 is changing it). P1, P2, P5 come
after et-33; P10-P15 wait for Norman's pick. Read the proposals' cards in `mockups/polish-audit.html` (screenshots in
`mockups/polish-audit/`) for each id.

1. **P3, one blue:** Settings, "Open Settings" and the "New version" bar use the old bright cyan (#22d3ee); the rest of the app the soft
   blue (#86d0ee); dialogs add a teal. Point `--color-accent` at the soft blue and drop the teal from ConfirmDialog; check every use
   (contrast on dark: text in the accent must stay readable; focus rings visible).
2. **P4, no commander art (offline):** Atlas rows and Chronicle's deck ranking show empty grey squares, a deck's page a big grey block.
   Fill the square with the deck's style colours (the archetype colours in app.css) and its first letter; leave the block out.
3. **P6, the duplicates notice (et-30):** its teal button and the two buttons acting as one switch: same look as the app's other
   dialogs, and Keep mentioning / Don't mention again as the app's own switch or segmented choice (as Settings uses).
4. **P7, Chronicle with no games:** one line and a "Start a game" button (like Atlas's empty card).
5. **P8, "No group yet":** Battlefield, Atlas and Chronicle say different things; Atlas offers "Add the first deck" without a group. One
   shared card: "No group yet" + one line pointing to the "+" in Settings, and an "Open Settings" button that lands on Settings' first
   page with the "+" in view (as Battlefield's does since et-28). Norman wants people to learn the "+": the card must NOT open the
   "+" menu itself or offer its own join/start. Atlas: no "Add the first deck" without a group.
6. **P9, Join a group / Start a new group:** an empty page with a small dim button: give them the look of the group page (et-26) and
   the Settings pages (et-20): the field, a short hint, the main button full width or as Settings' main buttons are.
Keep 100 % of everything else as it is. Tests for each (empty states, colours via computed style where useful). Done: npm test, check,
build, mobile-chromium e2e; one commit; README row marked; this file deleted; a phone check line; before/after screenshots.
