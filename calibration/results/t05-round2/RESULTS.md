# Calibration results: t05-round2

Status: stopped (max-minutes 180). Games played: 505. Round: 2. Started 2026-12-12T21:53:07.751Z.
Seed `t05`, ply cap 300, label depth 12, bots.json sha256 `dd43bb9ab646` (the roster used is saved here as bots.json). Positions played: 20 of the 20 start positions, both colors.
Engines open at most at once: 2 (limit 2). Bot searches cut short by the safety cap: 0 (must be 0).
Average loss is per bot move in centipawns at depth 12. "Clamped" counts each move at most 1000 (this is the figure T05 compares); "unclamped" counts a mate-sized blunder at its full size.
Hang mark: the coach's own `hang` tag on the bot's move. "Line-based" is the earlier reading (the opponent's best line starts with a capture netting 3 or more, and the bot's evaluation fell 200 or more). Threat, trade and exchange are other coach tags; they do not count toward the mark.

## Marks (T05)

- MET: 300 v 100 scores 60.0% over 40 games (needs 60% or more) (score300)
- not judged: 400 v 200: 25 of 40 games played (score400)
- MET: 500 v 300 scores 60.0% over 40 games (needs 60% or more) (score500)
- NOT MET: 600 v 400 scores 41.3% over 40 games (needs 60% or more) (score600)
- NOT MET: 700 v 500 scores 51.2% over 40 games (needs 60% or more) (score700)
- MET: 800 v 600 scores 81.3% over 40 games (needs 60% or more) (score800)
- MET: 900 v 700 scores 80.0% over 40 games (needs 60% or more) (score900)
- MET: 1000 v 800 scores 77.5% over 40 games (needs 60% or more) (score1000)
- MET: 1100 v 900 scores 78.8% over 40 games (needs 60% or more) (score1100)
- MET: 1200 v 1000 scores 82.5% over 40 games (needs 60% or more) (score1200)
- MET: 1300 v 1100 scores 82.5% over 40 games (needs 60% or more) (score1300)
- not judged: average loss per move is judged when every bot's own pairs have their 40 games; not yet for 200, 400 (400 v 200: 25 of 40 games played) (lossDrops)
- NOT MET: the 1300 bot scores 56.3% against the 1400 bot over 40 games (needs 20% to 50%) (join)
- not judged: 400 v 200: 25 of 40 games played (hang400)
- MET: the 500 bot hangs a piece (coach tag hang) in 38 of 40 games (needs 34 or more) (hang500)
- MET: the 600 bot hangs a piece (coach tag hang) in 40 of 40 games (needs 34 or more) (hang600)
- MET: the 700 bot hangs a piece (coach tag hang) in 37 of 40 games (needs 34 or more) (hang700)
- not judged: 400 to 700 pairs are not all played, so there is nothing to compare with (fewerHang800)
- not judged: 400 to 700 pairs are not all played, so there is nothing to compare with (fewerHang900)
- not judged: 400 to 700 pairs are not all played, so there is nothing to compare with (fewerHang1000)
- not judged: 400 to 700 pairs are not all played, so there is nothing to compare with (fewerHang1100)
- MET: the 800 to 1100 bots together miss a fork or skewer (coach tags missedFork, missedSkewer) on 20 of 42 chances (47.6%; a chance is a move tagged missedFork, missedSkewer, win-fork or win-skewer; needs 30% or more) (forkSkewer)
- NOT MET: the 1200 bot walks into a pin or discovered attack (coach tags pin, discovered) in 2 of 40 games (5.0%, needs 25% or more) (pinDiscovered1200)
- NOT MET: the 1300 bot walks into a pin or discovered attack (coach tags pin, discovered) in 4 of 80 games (5.0%, needs 25% or more) (pinDiscovered1300)
- MET: the 100 bot misses a mate in 1 in 12 of 12 chances (100.0%, needs 50% or more) (mate100)
- MET: the 200 bot misses a mate in 1 in 207 of 211 chances (98.1%, needs 50% or more) (mate200)
- MET: the 300 bot misses a mate in 1 in 140 of 150 chances (93.3%, needs 50% or more) (mate300)
- Overall: not met
- Reported, not counted: spot check 1600 v 1400: not played
- Reported, not counted: spot check 2000 v 1800: not played
- Reported, not counted: spot check 2400 v 2200: not played
- Reported, not counted: spot check 2800 v 2600: not played
- Reported, not counted: held-out positions: not played
- Reported, not counted: hang games, mean per bot: 400 to 700 n/a, 800 to 1100 31.3 (of 40)
- Reported, not counted: fork or skewer, the 800 bot: missed 3 of 8 chances, and missed one in 3 of 80 games
- Reported, not counted: fork or skewer, the 900 bot: missed 10 of 17 chances, and missed one in 10 of 80 games
- Reported, not counted: fork or skewer, the 1000 bot: missed 3 of 8 chances, and missed one in 3 of 80 games
- Reported, not counted: fork or skewer, the 1100 bot: missed 4 of 9 chances, and missed one in 4 of 80 games

## Pairs

| Pair | Games | Score (strong bot) | W | D | Cap draws | L | Avg plies | Strong avg loss (clamped / unclamped) | Weak avg loss (clamped / unclamped) | Strong hang games (coach tag) | Weak hang games (coach tag) | Strong line-based | Strong threat | Strong trade | Strong exchange |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| b0300 v b0100 | 40 | 60.0% | 8 | 18 | 14 | 0 | 197 | 224 / 9852 | 223 / 8931 | 34 | 28 | 40 | 37 | 30 | 4 |
| b0200 v b0100 | 40 | 55.0% | 4 | 23 | 13 | 0 | 222 | 278 / 12239 | 276 / 11464 | 34 | 38 | 40 | 37 | 32 | 9 |
| b0500 v b0300 | 40 | 60.0% | 10 | 26 | 2 | 2 | 151 | 166 / 4800 | 175 / 5241 | 38 | 29 | 39 | 29 | 10 | 7 |
| b0600 v b0400 | 40 | 41.3% | 5 | 23 | 0 | 12 | 143 | 141 / 2719 | 138 / 2681 | 40 | 37 | 40 | 33 | 9 | 7 |
| b0700 v b0500 | 40 | 51.2% | 11 | 19 | 0 | 10 | 127 | 155 / 2674 | 153 / 2597 | 37 | 39 | 40 | 35 | 14 | 2 |
| b0800 v b0600 | 40 | 81.3% | 27 | 11 | 0 | 2 | 104 | 130 / 2249 | 148 / 3081 | 33 | 38 | 39 | 20 | 8 | 4 |
| b0900 v b0700 | 40 | 80.0% | 27 | 10 | 0 | 3 | 104 | 125 / 2622 | 143 / 3072 | 33 | 37 | 38 | 21 | 9 | 4 |
| b1000 v b0800 | 40 | 77.5% | 28 | 6 | 0 | 6 | 101 | 103 / 1896 | 118 / 2407 | 34 | 39 | 39 | 14 | 5 | 4 |
| b1200 v b1000 | 40 | 82.5% | 33 | 0 | 0 | 7 | 71 | 86 / 1736 | 112 / 2676 | 20 | 32 | 37 | 18 | 11 | 5 |
| b1300 v b1100 | 40 | 82.5% | 33 | 0 | 0 | 7 | 65 | 79 / 1142 | 110 / 2637 | 23 | 31 | 28 | 9 | 3 | 2 |
| b1400 v b1300 | 40 | 43.8% | 13 | 7 | 2 | 18 | 126 | 81 / 2543 | 80 / 2150 | 11 | 23 | 20 | 7 | 5 | 2 |
| b1100 v b0900 | 40 | 78.8% | 31 | 1 | 0 | 8 | 69 | 90 / 2135 | 120 / 2599 | 25 | 38 | 31 | 11 | 6 | 4 |
| b0400 v b0200 | 25 | 72.0% | 11 | 14 | 0 | 0 | 125 | 196 / 5415 | 211 / 5872 | 22 | 21 | 24 | 21 | 12 | 2 |

Cap draws are games that hit the ply cap; they score half a point and are shown apart from real draws.

## Bots (over the games from the start positions; held-out games are not counted)

| Bot | Games | Moves | Avg loss clamped | Avg loss unclamped | Hang games (coach tag) | Line-based | Threat games | Trade games | Exchange games | Missed fork or skewer games | Fork or skewer chances (reported only) | Fork or skewer missed (reported only) | Pin or discovered games | Mate-in-1 chances | Missed | Miss rate |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| b0100 | 80 | 8366 | 251 | 10273 | 66 | 80 | 68 | 26 | 15 | 13 | 22 | 17 | 5 | 12 | 12 | 100.0% |
| b0200 | 65 | 6002 | 260 | 10584 | 55 | 65 | 56 | 44 | 12 | 16 | 25 | 24 | 4 | 211 | 207 | 98.1% |
| b0300 | 80 | 6961 | 203 | 7853 | 63 | 78 | 70 | 54 | 10 | 12 | 18 | 16 | 5 | 150 | 140 | 93.3% |
| b0400 | 65 | 4424 | 158 | 3646 | 59 | 64 | 51 | 21 | 5 | 8 | 25 | 13 | 1 | 48 | 25 | 52.1% |
| b0500 | 80 | 5563 | 160 | 3795 | 77 | 79 | 64 | 29 | 12 | 7 | 16 | 7 | 1 | 39 | 19 | 48.7% |
| b0600 | 80 | 4935 | 144 | 2872 | 78 | 80 | 63 | 23 | 13 | 2 | 12 | 4 | 2 | 20 | 13 | 65.0% |
| b0700 | 80 | 4612 | 150 | 2853 | 74 | 79 | 62 | 26 | 8 | 6 | 15 | 8 | 2 | 26 | 12 | 46.2% |
| b0800 | 80 | 4102 | 124 | 2326 | 72 | 79 | 41 | 22 | 7 | 3 | 8 | 3 | 2 | 48 | 15 | 31.3% |
| b0900 | 80 | 3467 | 123 | 2613 | 71 | 76 | 34 | 19 | 6 | 10 | 17 | 10 | 0 | 51 | 16 | 31.4% |
| b1000 | 80 | 3442 | 107 | 2217 | 66 | 77 | 32 | 13 | 5 | 3 | 8 | 3 | 1 | 45 | 10 | 22.2% |
| b1100 | 80 | 2679 | 100 | 2376 | 56 | 63 | 26 | 12 | 8 | 4 | 9 | 4 | 4 | 55 | 17 | 30.9% |
| b1200 | 40 | 1429 | 86 | 1736 | 20 | 37 | 18 | 11 | 5 | 2 | 2 | 2 | 2 | 38 | 5 | 13.2% |
| b1300 | 80 | 3807 | 80 | 1807 | 46 | 61 | 32 | 9 | 7 | 0 | 5 | 0 | 4 | 55 | 4 | 7.3% |
| b1400 | 40 | 2510 | 81 | 2543 | 11 | 20 | 7 | 5 | 2 | 3 | 10 | 3 | 2 | 25 | 12 | 48.0% |

## Label rates (the coach's tags on bot moves, good and bad: moves per 100 bot moves, then [games with at least one])

| Bot | activeKing | allowMate | backRank | castleLost | castles | centerPawn | develops | discovered | exchange | forcesMate | fork | hang | kingCenter | kingUp | mateDone | mateThreat | missedDiscovered | missedExchange | missedFork | missedFree | missedMate | missedPin | missedRemove | missedSkewer | opposition | oppositionWin | passer | passerAllowed | pin | pushPasser | removeDefender | saves | shield | skewer | stalemate | stopsMate | threat | trade | twice | undeveloped | win-discovered | win-exchange | win-fork | win-free | win-material | win-pin | win-removeDefender | win-skewer |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| b0100 | 0.0 [0] | 9.1 [77] | 0.2 [5] | 0.1 [7] | 0.0 [2] | 0.0 [2] | 0.1 [6] | 0.0 [3] | 0.3 [15] | 0.1 [3] | 0.3 [17] | 2.5 [66] | 0.0 [1] | 4.4 [30] | 0.0 [0] | 0.5 [21] | 0.0 [1] | 0.2 [12] | 0.2 [11] | 7.5 [79] | 0.5 [10] | 0.0 [0] | 0.3 [18] | 0.0 [3] | 0.1 [3] | 0.0 [3] | 0.3 [7] | 3.1 [59] | 0.0 [2] | 0.2 [10] | 0.4 [24] | 1.1 [49] | 0.0 [0] | 0.0 [3] | 0.0 [0] | 0.7 [31] | 3.3 [68] | 0.4 [26] | 0.0 [1] | 0.0 [1] | 0.0 [2] | 0.1 [7] | 0.1 [5] | 2.4 [60] | 4.2 [68] | 0.0 [1] | 0.1 [7] | 0.0 [0] |
| b0200 | 0.0 [2] | 1.4 [24] | 0.0 [2] | 0.1 [5] | 0.0 [0] | 0.0 [1] | 0.1 [5] | 0.0 [3] | 0.2 [12] | 12.7 [43] | 0.2 [9] | 2.6 [55] | 0.0 [1] | 2.4 [30] | 0.1 [4] | 0.2 [8] | 0.0 [3] | 0.3 [13] | 0.4 [15] | 7.8 [63] | 6.3 [44] | 0.0 [1] | 0.4 [17] | 0.0 [2] | 0.0 [1] | 0.2 [9] | 2.3 [31] | 0.7 [19] | 0.0 [1] | 1.8 [33] | 0.3 [13] | 2.8 [52] | 0.0 [0] | 0.0 [3] | 0.3 [16] | 0.1 [3] | 4.8 [56] | 1.1 [44] | 0.0 [1] | 0.0 [2] | 0.0 [1] | 0.1 [5] | 0.0 [1] | 2.0 [49] | 3.1 [43] | 0.1 [3] | 0.1 [4] | 0.0 [0] |
| b0300 | 0.1 [3] | 0.4 [18] | 0.1 [3] | 0.1 [6] | 0.0 [0] | 0.0 [2] | 0.1 [8] | 0.0 [2] | 0.1 [10] | 13.5 [52] | 0.1 [5] | 1.9 [63] | 0.0 [1] | 3.3 [34] | 0.1 [10] | 0.2 [7] | 0.0 [0] | 0.1 [7] | 0.2 [10] | 4.1 [74] | 4.5 [56] | 0.1 [4] | 0.4 [18] | 0.0 [2] | 0.0 [3] | 0.1 [7] | 3.8 [48] | 0.2 [11] | 0.1 [3] | 4.3 [50] | 0.2 [9] | 2.3 [56] | 0.0 [2] | 0.1 [5] | 0.2 [16] | 0.0 [1] | 3.5 [70] | 1.5 [54] | 0.0 [1] | 0.0 [0] | 0.0 [0] | 0.1 [8] | 0.0 [2] | 2.1 [51] | 5.7 [53] | 0.0 [0] | 0.0 [1] | 0.0 [0] |
| b0400 | 0.0 [0] | 1.0 [21] | 0.0 [1] | 0.0 [0] | 0.1 [3] | 0.0 [2] | 0.2 [11] | 0.0 [1] | 0.2 [5] | 2.6 [36] | 0.1 [4] | 6.1 [59] | 0.0 [0] | 5.9 [44] | 0.5 [22] | 0.1 [2] | 0.0 [1] | 0.1 [4] | 0.3 [8] | 4.1 [56] | 1.8 [32] | 0.0 [0] | 0.1 [2] | 0.0 [0] | 0.0 [1] | 1.1 [23] | 1.1 [23] | 0.8 [23] | 0.0 [0] | 7.1 [40] | 0.3 [11] | 4.2 [60] | 0.0 [0] | 0.0 [1] | 0.0 [0] | 0.1 [4] | 2.9 [51] | 0.6 [21] | 0.0 [0] | 0.0 [1] | 0.0 [1] | 0.3 [12] | 0.2 [7] | 7.5 [63] | 9.2 [55] | 0.0 [2] | 0.3 [13] | 0.1 [4] |
| b0500 | 0.0 [0] | 2.4 [34] | 0.1 [4] | 0.0 [2] | 0.0 [1] | 0.0 [2] | 0.3 [16] | 0.0 [0] | 0.2 [12] | 1.1 [24] | 0.4 [16] | 5.4 [77] | 0.0 [1] | 7.5 [47] | 0.4 [20] | 0.2 [7] | 0.0 [0] | 0.1 [3] | 0.1 [4] | 3.7 [72] | 0.9 [29] | 0.0 [0] | 0.1 [8] | 0.1 [3] | 0.0 [2] | 0.7 [20] | 0.5 [15] | 1.3 [36] | 0.0 [1] | 3.5 [37] | 0.3 [14] | 2.4 [62] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.2 [7] | 2.8 [64] | 0.6 [29] | 0.0 [1] | 0.0 [0] | 0.0 [0] | 0.2 [10] | 0.1 [8] | 6.7 [77] | 8.9 [70] | 0.0 [1] | 0.2 [12] | 0.0 [1] |
| b0600 | 0.0 [0] | 1.8 [49] | 0.1 [3] | 0.0 [1] | 0.1 [3] | 0.1 [3] | 0.5 [23] | 0.0 [1] | 0.3 [13] | 1.0 [22] | 0.2 [7] | 5.7 [78] | 0.0 [1] | 7.1 [52] | 0.1 [6] | 0.1 [3] | 0.0 [0] | 0.0 [1] | 0.1 [1] | 3.7 [65] | 0.7 [23] | 0.0 [0] | 0.2 [10] | 0.0 [1] | 0.0 [2] | 1.2 [28] | 0.5 [15] | 1.5 [35] | 0.1 [2] | 4.3 [37] | 0.2 [7] | 2.8 [58] | 0.0 [2] | 0.0 [0] | 0.0 [1] | 0.2 [10] | 2.9 [63] | 0.5 [23] | 0.0 [0] | 0.0 [0] | 0.0 [1] | 0.3 [13] | 0.2 [8] | 7.3 [74] | 6.9 [70] | 0.0 [0] | 0.2 [11] | 0.0 [0] |
| b0700 | 0.0 [0] | 1.8 [44] | 0.1 [4] | 0.1 [4] | 0.1 [3] | 0.0 [1] | 0.5 [18] | 0.0 [1] | 0.2 [8] | 1.1 [16] | 0.2 [10] | 5.7 [74] | 0.0 [0] | 6.8 [42] | 0.3 [14] | 0.1 [4] | 0.0 [1] | 0.1 [4] | 0.2 [6] | 4.7 [67] | 0.6 [18] | 0.0 [0] | 0.3 [10] | 0.0 [0] | 0.1 [2] | 0.8 [19] | 0.5 [13] | 1.5 [35] | 0.0 [1] | 3.4 [34] | 0.3 [14] | 3.5 [62] | 0.0 [1] | 0.1 [2] | 0.0 [0] | 0.3 [11] | 2.8 [62] | 0.6 [26] | 0.0 [0] | 0.0 [0] | 0.0 [1] | 0.2 [10] | 0.2 [7] | 6.2 [71] | 7.0 [65] | 0.1 [2] | 0.2 [10] | 0.0 [0] |
| b0800 | 0.0 [0] | 1.0 [28] | 0.0 [1] | 0.0 [0] | 0.2 [9] | 0.0 [2] | 0.5 [20] | 0.0 [2] | 0.2 [7] | 2.4 [30] | 0.3 [9] | 5.0 [72] | 0.0 [0] | 3.9 [33] | 0.8 [33] | 0.0 [2] | 0.0 [1] | 0.1 [6] | 0.1 [3] | 4.5 [67] | 0.9 [22] | 0.1 [4] | 0.3 [10] | 0.0 [0] | 0.1 [3] | 0.5 [9] | 0.8 [19] | 0.9 [21] | 0.0 [0] | 4.4 [37] | 0.3 [11] | 4.5 [68] | 0.0 [0] | 0.0 [1] | 0.0 [0] | 0.2 [7] | 1.8 [41] | 0.6 [22] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.4 [13] | 0.1 [5] | 6.9 [76] | 7.7 [66] | 0.0 [2] | 0.4 [15] | 0.0 [0] |
| b0900 | 0.0 [0] | 1.1 [26] | 0.1 [2] | 0.0 [1] | 0.1 [4] | 0.0 [1] | 0.4 [14] | 0.0 [0] | 0.2 [6] | 3.1 [35] | 0.3 [9] | 5.2 [71] | 0.0 [1] | 3.7 [18] | 1.0 [34] | 0.1 [2] | 0.0 [0] | 0.1 [2] | 0.2 [8] | 3.7 [57] | 1.0 [24] | 0.1 [1] | 0.2 [6] | 0.1 [2] | 0.0 [1] | 0.5 [8] | 0.7 [12] | 0.4 [12] | 0.0 [0] | 3.6 [25] | 0.1 [5] | 6.1 [71] | 0.0 [1] | 0.0 [0] | 0.0 [0] | 0.6 [13] | 1.4 [34] | 0.6 [19] | 0.0 [0] | 0.0 [0] | 0.0 [1] | 0.3 [11] | 0.2 [6] | 6.3 [68] | 7.8 [59] | 0.1 [2] | 0.1 [4] | 0.0 [0] |
| b1000 | 0.0 [0] | 1.1 [28] | 0.1 [5] | 0.0 [1] | 0.4 [15] | 0.0 [1] | 1.0 [32] | 0.0 [1] | 0.1 [5] | 3.5 [31] | 0.2 [8] | 4.7 [66] | 0.1 [2] | 2.1 [20] | 1.0 [35] | 0.1 [4] | 0.0 [0] | 0.0 [1] | 0.1 [3] | 3.1 [49] | 0.6 [16] | 0.0 [1] | 0.1 [5] | 0.0 [0] | 0.0 [0] | 0.1 [2] | 0.3 [5] | 0.7 [18] | 0.1 [1] | 2.8 [22] | 0.3 [9] | 7.3 [71] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.4 [11] | 1.2 [32] | 0.4 [13] | 0.0 [0] | 0.0 [0] | 0.1 [2] | 0.3 [11] | 0.1 [5] | 6.6 [73] | 7.1 [60] | 0.1 [2] | 0.3 [9] | 0.0 [0] |
| b1100 | 0.0 [0] | 1.1 [24] | 0.3 [7] | 0.0 [1] | 0.3 [9] | 0.1 [3] | 0.9 [23] | 0.0 [0] | 0.3 [8] | 4.3 [32] | 0.1 [4] | 4.3 [56] | 0.0 [0] | 0.9 [8] | 1.4 [38] | 0.1 [3] | 0.0 [1] | 0.1 [3] | 0.1 [4] | 2.1 [43] | 0.6 [12] | 0.0 [1] | 0.1 [3] | 0.0 [0] | 0.0 [0] | 0.2 [1] | 0.4 [5] | 0.3 [6] | 0.1 [4] | 1.3 [11] | 0.3 [7] | 7.0 [72] | 0.0 [1] | 0.0 [0] | 0.0 [0] | 0.1 [3] | 1.3 [26] | 0.4 [12] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.3 [8] | 0.2 [4] | 8.3 [74] | 6.9 [62] | 0.0 [1] | 0.3 [7] | 0.0 [0] |
| b1200 | 0.0 [0] | 0.4 [5] | 0.0 [0] | 0.0 [0] | 0.3 [5] | 0.1 [1] | 0.9 [12] | 0.1 [1] | 0.3 [5] | 7.0 [29] | 0.4 [6] | 2.1 [20] | 0.0 [0] | 0.3 [3] | 2.3 [33] | 0.1 [1] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 2.3 [22] | 0.8 [10] | 0.0 [0] | 0.2 [2] | 0.1 [2] | 0.0 [0] | 0.0 [0] | 0.5 [6] | 0.1 [2] | 0.1 [1] | 1.2 [10] | 0.1 [2] | 8.0 [36] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.3 [3] | 1.4 [18] | 0.8 [11] | 0.0 [0] | 0.0 [0] | 0.2 [3] | 0.3 [5] | 0.0 [0] | 8.6 [35] | 7.4 [31] | 0.2 [2] | 0.1 [2] | 0.0 [0] |
| b1300 | 0.0 [0] | 1.3 [20] | 0.1 [4] | 0.1 [5] | 0.4 [17] | 0.0 [0] | 0.9 [31] | 0.1 [2] | 0.2 [7] | 2.4 [38] | 0.2 [7] | 1.9 [46] | 0.0 [0] | 2.5 [11] | 1.3 [50] | 0.1 [2] | 0.0 [1] | 0.2 [5] | 0.0 [0] | 1.3 [36] | 0.3 [9] | 0.1 [2] | 0.1 [5] | 0.0 [0] | 0.0 [0] | 0.0 [1] | 0.1 [2] | 0.4 [13] | 0.1 [2] | 0.8 [14] | 0.4 [12] | 6.1 [74] | 0.1 [2] | 0.0 [0] | 0.0 [0] | 0.3 [10] | 1.1 [32] | 0.3 [9] | 0.0 [0] | 0.0 [0] | 0.0 [1] | 0.3 [12] | 0.1 [5] | 5.5 [67] | 6.5 [63] | 0.1 [4] | 0.5 [17] | 0.0 [0] |
| b1400 | 0.0 [0] | 0.5 [9] | 0.1 [2] | 0.1 [2] | 0.2 [6] | 0.1 [2] | 0.9 [20] | 0.0 [1] | 0.1 [2] | 4.0 [16] | 0.1 [2] | 0.5 [11] | 0.1 [1] | 0.8 [10] | 0.5 [12] | 0.2 [5] | 0.0 [0] | 0.0 [1] | 0.1 [2] | 2.6 [29] | 1.0 [10] | 0.1 [2] | 0.1 [3] | 0.0 [1] | 0.0 [0] | 0.0 [0] | 0.5 [7] | 0.3 [5] | 0.0 [1] | 1.7 [10] | 0.2 [5] | 6.3 [34] | 0.0 [1] | 0.0 [0] | 0.0 [0] | 0.2 [4] | 0.4 [7] | 0.2 [5] | 0.0 [0] | 0.0 [1] | 0.0 [1] | 0.4 [8] | 0.3 [3] | 5.5 [36] | 7.2 [30] | 0.2 [2] | 0.3 [7] | 0.0 [0] |

Every game with its moves and per-move labels is in `games.jsonl` (kept gzipped outside the repo from now on).
