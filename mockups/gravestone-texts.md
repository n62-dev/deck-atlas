# Wanted: last words for the gravestones

In our life counter, a player who is knocked out gets a gravestone on their part of the screen: a symbol for what killed
them, and one line of text. We need those lines.

**What fits**
- At most 60 characters. The stones are small.
- English, readable at a glance, funny or grim. It is read to someone who just lost, so tease the death, not the player.
- Nods to Magic's lore are very welcome: Phyrexia, the Eldrazi, Urza, Innistrad.
- Your own words, please. No quotes from real cards, because the app may become public.
- No player or deck names: each line has to work for anyone.

About 10 lines per cause would be great. Fewer is fine; even 3 each is enough to start.

| Cause | When it shows | Example, to be replaced |
|---|---|---|
| Life | life reached 0 | Life was a resource. It ran out. |
| Commander damage | 21 damage from one commander | Slain by a legend, which is at least a story. |
| Poison | 10 poison counters | The oil found a way in. |
| Empty library | had to draw with no cards left | Read every book. There was no sequel. |
| Gave up | conceded | Left for a quieter plane. |
| Card effect | a card said so | Read the card. It explained everything. |
| Other | anything else | Nobody is quite sure what happened. |

## Lore lines (second try, preferred)

Norman (2026-12-18): about Magic's lore, not banter; 4 to 10 per cause is enough. Short like the friend's poison lines. The banter
draft below stays as the fallback.

### Life
- Spark extinguished
- Returned to the Blind Eternities
- Faded from the Multiverse
- Sent to the Underworld
- Claimed by Erebos
- Became a geist of Innistrad
- Laid to rest in Thraben
- Embalmed in Naktamun

### Commander damage
- Felled in single combat
- Fell before the Dragonlord
- Conquered by a khan of Tarkir
- Judged by the Legion
- Fell before the Guildmaster
- Slain in the Brothers' War

### Empty library
- Memories stolen by House Dimir
- Thoughts scattered to the Aether
- Lost in the halls of Tolaria
- Every secret spent
- Erased from memory

### Gave up
- Planeswalked away
- Left for another plane
- Fled into the Blind Eternities
- Took an Omenpath home
- Yielded with honour

### Card effect
- Claimed by a demonic pact
- Bound by an Orzhov contract
- Petrified by a gorgon's gaze
- Doomed by the gods of Theros
- Unmade by a single spell
- Fate rewritten

### Other
- Consumed by the Eldrazi
- Swallowed by the Roil
- Lost to the time rifts of Dominaria
- Fate unknown

### Burned (later)
- Burned
- Scorched by dragonfire
- Turned to ashes on Shiv
- Fed to the Firemind
- Lost in an Izzet experiment

### Drained (later)
- Drained
- Bled dry by the Legion of Dusk
- Fed to the Markov line
- Debt collected by the Orzhov
- Soul taken by Ob Nixilis

### Trampled (later)
- Trampled
- Overrun by the Gruul clans
- Crushed by the gargantuans of Naya
- Flattened by an Eldrazi titan
- Run down by a Tarkir horde

## Banter lines (first draft, fallback)

Drafted by Claude for Norman to approve (2026-12-18), except poison: a friend's. The first lines of Life to Other are the ones in the app
already. Strike or change any line; at most 60 characters each.

### Life
- Life was a resource. It ran out.
- Every planeswalker walks home eventually.
- Out of life, out of options.
- The last point went quietly.
- Counted down to zero, as all things do.
- Fought to the final heartbeat.
- Zero is a lonely number.
- The healers arrived one turn too late.
- Paid the final cost in full.
- Here lies a total of nothing.

### Commander damage
- Slain by a legend, which is at least a story.
- Blocked everyone except the one who mattered.
- Twenty-one reasons to respect a legend.
- Met a commander. Did not survive the meeting.
- The general sends regards.
- Fell to the one who leads.
- Legends rarely need a second try.
- Should have blocked the big one.
- Outranked.
- A commander's work is never done. Yours is.

### Poison
Done: a friend's 13 lines, in `src/features/battlefield/gravestone.ts` (2026-12-18).

### Empty library
- Read every book. There was no sequel.
- The archive has closed for good.
- Drew a blank. Literally.
- Ran out of pages before the story ended.
- The library is closed. No returns.
- Searched the shelves. Found only dust.
- Knew too much, had too little left.
- Decked, in the most literal way.
- Reached for one more card. There was none.
- Thought so hard there was nothing left.

### Gave up
- Left for a quieter plane.
- Chose the next game.
- Saw the end coming and took a shortcut.
- Retired with dignity, mostly.
- Folded the map and went home.
- Wise enough to know.
- Walked out before the last act.
- Conceded, never defeated in spirit.
- Took the scenic route out.
- Will be back. With a better deck.

### Card effect
- Read the card. It explained everything.
- It resolved, to some regret.
- The rules text was very clear.
- Undone by the fine print.
- The stack giveth, the stack taketh away.
- Should have kept an answer.
- Lost to a card nobody remembered.
- Didn't read the whole card. It mattered.
- Victim of another way to win.
- The judge confirmed it. Sorry.

### Other
- Nobody is quite sure what happened.
- Lost somewhere between the planes.
- The cause is classified.
- Fell to forces beyond the counter.
- Vanished. The table blames the mana.
- Gone, for reasons best left unsaid.
- The scribes lost the details.
- Mysterious, as all good exits are.

### Burned (later: small hits, after the trial)
- Burned
- Death by a thousand pings.
- Pinged into dust.
- Every little spark added up.
- Slowly roasted.
- Smouldered away.
- Picked apart, one point at a time.
- Nickel-and-dimed to death.
- Charred.
- The embers finished the job.

### Drained (later: another player gained the life)
- Drained
- Life flowed to someone thirstier.
- Their loss was someone's gain. Literally.
- Sipped dry.
- Fed a vampire's appetite.
- Bled into another's cup.
- Siphoned.
- Donated, involuntarily.
- Every drop went across the table.
- Emptied, one sip at a time.

### Trampled (later: one big hit)
- Trampled
- Flattened in one swing.
- Run over by something enormous.
- Hit by everything at once.
- Crushed under the charge.
- One attack. No survivors.
- The stampede didn't stop.
- Stepped on.
- Run down.
- Should have had more blockers.
