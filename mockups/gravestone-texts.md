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

## Lines (Norman's pick, 2026-12-18)

Magic's lore, not banter (Norman, 2026-12-18), short like a friend's poison lines. Life to Other are in `src/features/battlefield/gravestone.ts`;
burned, drained and trampled wait for the detection in BACKLOG.md.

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
