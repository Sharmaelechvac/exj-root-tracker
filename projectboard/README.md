# ProjectBoard (EXJ Root)

One screen: every address, its current phase (trade always named), and the date it is ready. Sorted by ready date; "Date TBD" last.

- **Who gets it:** only builder editions listed in `projectboard/enabled.json` (`"enabled": ["exj"]`). The edition id is the `edition` value in `edition.json`. To switch on another builder later: add its id there and give that repo its own `projectboard/data.json`.
- **Where the data is:** `projectboard/data.json`, copied from each home's own page (the "What's Next" stage list and "Ready dates on record"). Nothing is guessed: a missing date is `null` and shows as **Date TBD**.
- **After any edit of data.json run:** `python3 tools/projectboard_check.py` (checks every phase and date against the house pages; also fails on price-like text).
- **Read-only:** no uploads, no sign-in, no secrets, no prices.

- **Logos:** Infinity uses the official logo from infinityhomesgroup.com (`logo-infinity.png`). Morgan Weston has no official logo on file, so the board and hub tiles use an MW initials badge (the name is in the alt text / label).
