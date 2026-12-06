# ProjectBoard (EXJ Root)

One interactive table: a row per address, a column for every stage (job order) and every Sharma-trade inspection, each with its date. Tap a header to sort (tap again to reverse, a third time to reset), search by address, filter by builder and by the stage that is open now, tap a row to open the house.

- **Stages (columns):** Underground, TUG Install, Elec Rough-In, HVAC Rough-In, Elec Trim, HVAC Machine & Trims. A green check is done (its date); an outlined "Ready" chip is a ready date that has not happened yet; a gold cell is a stage that is open now; a dash means no date on file.
- **Inspections (columns):** Underground, TUG (Preliminary Power Release), Rough Elec, Rough HVAC - result (Passed / Failed / Cancelled / Scheduled) and date.
- **Who gets it:** only builder editions listed in `projectboard/enabled.json` (`"enabled": ["exj"]`).
- **Where the data is:** `projectboard/table.json` (every stage + inspection cell) and `projectboard/data.json` (which stages are open now, builder, last update), all copied from each home's own page (What's Next, Completed Tasks, Inspection Records). Nothing is guessed: a missing date has no date key and shows as a dash. Builder inspections on the same permit (plumbing, foundation, lintel, roof, siding...) are not Sharma trades and are not in the table.
- **After any edit run both checks:** `python3 tools/projectboard_check.py` and `python3 tools/projectboard_table_check.py` (every stage, result, number and date is checked against the house page; also fail on price-like text).
- **Read-only:** no uploads, no sign-in, no secrets, no prices.
