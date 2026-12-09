# Swisserk

Browser-based chess tournament pairing and standings manager. Unlike FIDE's rules, the system allows a Berserk feature similar to the one in Arena tournaments on [Lichess](https://lichess.org), as well as participants joining, leaving, and re-pairing between any consecutive rounds.

The Berserk feature allows a player to sacrifice half of their time along with the increment during a game in order to gain double the score.

## Features

- Swiss, Round Robin, and Double Round Robin formats
- Player list with ELO/UKD (Ulusal Kuvvet Derecesi, national chess rating according to TCF / Turkish Chess Federation)
- Players joining, leaving, and re-pairing between rounds, unlike FIDE's rules where a player must join before the second round and cannot leave for more than 1 round
- Follows [FIDE Dutch System Rules](https://handbook.fide.com/chapter/C0403202602) up to (not including) `[C14] Minimise the number of resident downfloaters who received a downfloat the previous round`
- Round pairing with bye handling, forfeits, and additional berserk results (`2-0`, `0-2`)
- Standings with tie-breaks (DE, BH, BH-C1, SB, AOB, WIN) and initial/final cross-tables
- Local browser autosave (`localStorage`) plus JSON import/export

## Build

Requires Node.js.

```bash
npm install

# Run dev server
npm run dev

# Build a single standalone HTML file into dist/index.html
npm run build
```
