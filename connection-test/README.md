# Connection test (step 2)

Throwaway. Shows how often and how quickly two phones reach each other without a server of ours. Delete it when step 2 is
decided. `npm ci && npm run build` makes `dist/`.

**Turn Tailscale and other VPNs off on both phones.** They connect the phones by themselves and would hide the answer.

1. Open the page on both phones, enter the same test word, and add the page to the Home Screen. Continue in the installed one.
2. Both on **mobile data**: phone B taps *Join* and stays open. Phone A taps *Connect 10 times* (one to six minutes). Then swap.
3. Both joined: lock phone A for 10 seconds, unlock, and wait for `RECOVERED`. Again with 2 minutes, then 10 minutes.
4. One phone on Wi-Fi, the other on mobile data: step 2 again.
5. Start the always-on peer at home, `npm ci && node pi.mjs <test word>` (Node 22 or newer), and repeat 2 and 3.
6. *Copy results* on both phones.

Trystero's documentation expects 10 to 15% of connections to need a relay (TURN). Two phones on mobile data are the hard case.
