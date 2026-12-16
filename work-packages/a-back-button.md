# A. Back button

Plan: "Back button (before 5g)". Touches `src/ui`, `src/App.svelte`, Battlefield's end screen, e2e.

Norman decided (2026-12-16): on the end screen, back does what "Back to game" does.

Implement the plan step "Back button (before 5g)".

Goal: Android's back button must never leave the app by accident.
- A dialog or overlay is open: back closes it. Overlay.svelte already does this through
  src/ui/close-on-back.ts (CloseWatcher). Keep that, and don't add history entries for overlays. The QR
  scanner (src/features/settings/Scanner.svelte) is an overlay too: closing it with back must also turn
  the camera off; e2e/qr-code.spec.ts must keep passing.
- Inside an area, on a screen above its first one: back goes back one screen. Today that is only
  Battlefield's end screen, where back does what "Back to game" does. Atlas and Chronicle have no inner
  screens yet (deck pages come in step 6), so build nothing for them.
- In an area that is not home (Atlas, Chronicle, Settings): back goes home.
- At home, also during a running game: the first press shows "Press back again to exit". A second press
  within about 2 seconds leaves the app. After that the message goes away and the next press shows it again.
- "Home" is the first screen: today the Battlefield tab, after 5g the atlas device. The module only asks
  "am I at home?", so 5g needs no change to it.

How:
- One small module in src/ui next to close-on-back.ts, with a small test file.
- Keep a guard entry on top of the browser history (history.pushState). On popstate, work out what back
  means, then push the guard again. Only the "press back again" case lets the second press through.
- Chrome skips history entries that were added without a tap (its history manipulation intervention).
  Push the guard after the first tap (pointerdown), not at startup.
- The guard uses the address without its hash. The QR join link (#join=...) holds the group key, and
  openedToJoin() in src/features/settings/join-link.ts removes it on purpose; it must never come back
  into the history. This matters twice: src/App.svelte also listens for address changes (followJoinLink on
  hashchange, and {#key joinLinks} around Settings, from commit 986e8bb), so going back onto an entry with
  another # sets that off too. Pushing the guard itself doesn't. Keep e2e/qr-code.spec.ts passing,
  including its test of a link opened in a tab that already shows the app.
- In src/App.svelte, where the area is chosen, keep the guard in step with the area the user is on.
- The message is a short toast: easy to see, not blocking, never over the life counter's buttons, and it
  respects reduce motion.
- iPhone has no back button, but Safari's swipe back goes through popstate too: nothing may break there.

Tests: e2e with simulated back presses (page.goBack(), popstate) for each level above, including a running
game and the end screen, and back with several fingers down on the life counter.

Write what back does at each level into the plan step's text when you tick it. Say in your report that
Norman still has to try it on an Android phone, because Chrome's behaviour can't be fully tested here.
