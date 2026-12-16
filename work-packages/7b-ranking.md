# 7b. Ranking

Part 7b of PLAN.md. Read [steps-6-and-7.md](steps-6-and-7.md) first.

Mockups: mockups/3-atlas.html → Chronicle, chronicle.js.
- Chronicle's first screen (src/features/chronicle/Chronicle.svelte is empty so far): the switch
  Players | Decks | Games, Players first. Games is 7d: leave it out until then.
- Rows from ranking: place, name, percentage, "7 of 16"; your own row stands out, your own decks have their
  owner in blue. Below a line, everyone with fewer than 5 games with only the record. The line about luck
  under the list.
- Chips for table size ("All tables", "Table of 3" ... for the sizes that occurred; the heading then says
  "Win rate at tables of 3") and year (only once games come from two years), through pick. Players and
  Decks only.
- Leave out the "?" beside the heading: its page is a backlog task ("Explaining the number in Chronicle").
- A deck opens its page in Atlas (through App.svelte); a player opens their page once 7c is built.
- Check the screen's numbers against the old standings in e2e: load tools/move-old-data/made-up-backup.json
  through the script and compare with made-up-standings.json.
Report: how Norman compares the ranking on the phone with the old page.
