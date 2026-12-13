# Calibration results: combined: t05s3-round1, t05s3-round2

Judged together from the saved per-move labels of 2 runs of one sitting. Each pair is taken from the run that played it most, and only when both bots are the same as in the final bots.json.

- b1200 v b1000: 40 games from t05s3-round1
- b1300 v b1100: 40 games from t05s3-round1
- b1400 v b1300: 40 games from t05s3-round1
- b0300 v b0100: 40 games from t05s3-round1
- b0200 v b0100: 40 games from t05s3-round1
- b0600 v b0400: 40 games from t05s3-round2
- b0500 v b0300: 40 games from t05s3-round2
- b0800 v b0600: 40 games from t05s3-round2
- b0700 v b0500: 40 games from t05s3-round2
- b0400 v b0200: 40 games from t05s3-round2
- b1000 v b0800: 40 games from t05s3-round2
- b0900 v b0700: 40 games from t05s3-round2
- b1100 v b0900: 40 games from t05s3-round2

Left out:

- b0600 v b0400 from t05s3-round1 is left out: b0600 and b0400 changed afterwards
- b0700 v b0500 from t05s3-round1 is left out: b0700 and b0500 changed afterwards
- b0800 v b0600 from t05s3-round1 is left out: b0800 and b0600 changed afterwards
- b0900 v b0700 from t05s3-round1 is left out: b0900 and b0700 changed afterwards
- b0500 v b0300 from t05s3-round1 is left out: b0500 changed afterwards
- b0400 v b0200 from t05s3-round1 is left out: b0400 changed afterwards
- b1000 v b0800 from t05s3-round1 is left out: b0800 changed afterwards
- b1100 v b0900 from t05s3-round1 is left out: b0900 changed afterwards


Status: combined. Games played: 520. Round: all. Started 2026-12-13T01:01:26.298Z.
Seed `t05`, ply cap 300, label depth 12, bots.json sha256 `5458e93d56a3` (the roster used is saved here as bots.json). Positions played: 20 of the 20 start positions, both colors.
Engines open at most at once: 2 (limit 2). Bot searches cut short by the safety cap: 0 (must be 0).
Average loss is per bot move in centipawns at depth 12. "Clamped" counts each move at most 1000 (this is the figure T05 compares); "unclamped" counts a mate-sized blunder at its full size.
Hang mark: the coach's own `hang` tag on the bot's move. "Line-based" is the earlier reading (the opponent's best line starts with a capture netting 3 or more, and the bot's evaluation fell 200 or more). Threat, trade and exchange are other coach tags; they do not count toward the mark.

## Marks (T05)

- MET: 300 v 100 scores 60.0% over 40 games (needs 60% or more) (score300)
- MET: 400 v 200 scores 68.8% over 40 games (needs 60% or more) (score400)
- NOT MET: 500 v 300 scores 57.5% over 40 games (needs 60% or more) (score500)
- MET: 600 v 400 scores 61.3% over 40 games (needs 60% or more) (score600)
- MET: 700 v 500 scores 76.3% over 40 games (needs 60% or more) (score700)
- MET: 800 v 600 scores 72.5% over 40 games (needs 60% or more) (score800)
- MET: 900 v 700 scores 77.5% over 40 games (needs 60% or more) (score900)
- MET: 1000 v 800 scores 70.0% over 40 games (needs 60% or more) (score1000)
- MET: 1100 v 900 scores 73.8% over 40 games (needs 60% or more) (score1100)
- MET: 1200 v 1000 scores 82.5% over 40 games (needs 60% or more) (score1200)
- MET: 1300 v 1100 scores 73.8% over 40 games (needs 60% or more) (score1300)
- NOT MET: average loss per move, clamped (unclamped): 100 251 (10273), 200 244 (9345), 300 191 (6907), 400 160 (3809), 500 145 (3077), 600 131 (2707), 700 122 (2387), 800 112 (1938), 900 100 (2132), 1000 104 (2141), 1100 93 (1950), 1200 86 (1736), 1300 83 (2235). Does not drop at: 900 to 1000 (lossDrops)
- MET: the 1300 bot scores 31.3% against the 1400 bot over 40 games (needs 20% to 50%) (join)
- MET: the 400 bot hangs a piece (coach tag hang) in 35 of 40 games (needs 34 or more) (hang400)
- MET: the 500 bot hangs a piece (coach tag hang) in 38 of 40 games (needs 34 or more) (hang500)
- MET: the 600 bot hangs a piece (coach tag hang) in 39 of 40 games (needs 34 or more) (hang600)
- MET: the 700 bot hangs a piece (coach tag hang) in 38 of 40 games (needs 34 or more) (hang700)
- MET: the 800 bot hangs a piece (coach tag hang) in 32 of 40 games, fewer than the lowest of 400 to 700 (35) (fewerHang800)
- MET: the 900 bot hangs a piece (coach tag hang) in 32 of 40 games, fewer than the lowest of 400 to 700 (35) (fewerHang900)
- NOT MET: the 1000 bot hangs a piece (coach tag hang) in 37 of 40 games, fewer than the lowest of 400 to 700 (35) (fewerHang1000)
- MET: the 1100 bot hangs a piece (coach tag hang) in 27 of 40 games, fewer than the lowest of 400 to 700 (35) (fewerHang1100)
- MET: the 800 to 1100 bots together miss a fork or skewer (coach tags missedFork, missedSkewer) on 19 of 44 chances (43.2%; a chance is a move tagged missedFork, missedSkewer, win-fork or win-skewer; needs 30% or more) (forkSkewer)
- MET: the 100 bot misses a mate in 1 in 12 of 12 chances (100.0%, needs 50% or more) (mate100)
- MET: the 200 bot misses a mate in 1 in 224 of 229 chances (97.8%, needs 50% or more) (mate200)
- MET: the 300 bot misses a mate in 1 in 119 of 129 chances (92.2%, needs 50% or more) (mate300)
- Overall: not met
- Reported, not counted: pin or discovered, the 1200 bot walks into one (coach tags pin, discovered) in 2 of 40 games (5.0%; the old goal was 25% or more; report only, not a mark)
- Reported, not counted: pin or discovered, the 1300 bot walks into one (coach tags pin, discovered) in 8 of 80 games (10.0%; the old goal was 25% or more; report only, not a mark)
- Reported, not counted: spot check 1600 v 1400: not played
- Reported, not counted: spot check 2000 v 1800: not played
- Reported, not counted: spot check 2400 v 2200: not played
- Reported, not counted: spot check 2800 v 2600: not played
- Reported, not counted: held-out positions: not played
- Reported, not counted: hang games, mean per bot: 400 to 700 37.5, 800 to 1100 32.0 (of 40)
- Reported, not counted: fork or skewer, the 800 bot: missed 7 of 13 chances, and missed one in 7 of 80 games
- Reported, not counted: fork or skewer, the 900 bot: missed 7 of 12 chances, and missed one in 7 of 80 games
- Reported, not counted: fork or skewer, the 1000 bot: missed 3 of 6 chances, and missed one in 3 of 80 games
- Reported, not counted: fork or skewer, the 1100 bot: missed 2 of 13 chances, and missed one in 2 of 80 games

## Pairs

| Pair | Games | Score (strong bot) | W | D | Cap draws | L | Avg plies | Strong avg loss (clamped / unclamped) | Weak avg loss (clamped / unclamped) | Strong hang games (coach tag) | Weak hang games (coach tag) | Strong line-based | Strong threat | Strong trade | Strong exchange |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| b1200 v b1000 | 40 | 82.5% | 33 | 0 | 0 | 7 | 71 | 86 / 1736 | 112 / 2676 | 20 | 32 | 37 | 18 | 11 | 5 |
| b1300 v b1100 | 40 | 73.8% | 28 | 3 | 0 | 9 | 88 | 83 / 1482 | 98 / 1952 | 30 | 32 | 33 | 17 | 9 | 2 |
| b1400 v b1300 | 40 | 68.8% | 20 | 9 | 6 | 5 | 136 | 73 / 2306 | 84 / 2722 | 6 | 32 | 16 | 11 | 6 | 0 |
| b0300 v b0100 | 40 | 60.0% | 8 | 18 | 14 | 0 | 197 | 224 / 9852 | 223 / 8931 | 34 | 28 | 40 | 37 | 30 | 4 |
| b0200 v b0100 | 40 | 55.0% | 4 | 23 | 13 | 0 | 222 | 278 / 12239 | 276 / 11464 | 34 | 38 | 40 | 37 | 32 | 9 |
| b0600 v b0400 | 40 | 61.3% | 15 | 19 | 0 | 6 | 116 | 136 / 3057 | 140 / 3319 | 39 | 38 | 39 | 28 | 15 | 4 |
| b0500 v b0300 | 40 | 57.5% | 8 | 25 | 5 | 2 | 168 | 146 / 3162 | 152 / 3438 | 38 | 26 | 39 | 30 | 17 | 7 |
| b0800 v b0600 | 40 | 72.5% | 23 | 12 | 0 | 5 | 102 | 113 / 1702 | 126 / 2306 | 32 | 38 | 37 | 18 | 11 | 4 |
| b0700 v b0500 | 40 | 76.3% | 24 | 13 | 0 | 3 | 109 | 131 / 2478 | 145 / 2947 | 38 | 37 | 40 | 26 | 15 | 3 |
| b0400 v b0200 | 40 | 68.8% | 16 | 21 | 2 | 1 | 137 | 177 / 4221 | 189 / 4664 | 35 | 32 | 40 | 36 | 20 | 5 |
| b1000 v b0800 | 40 | 70.0% | 24 | 8 | 0 | 8 | 102 | 98 / 1772 | 110 / 2174 | 37 | 38 | 40 | 20 | 5 | 2 |
| b0900 v b0700 | 40 | 77.5% | 25 | 12 | 0 | 3 | 110 | 97 / 1827 | 112 / 2297 | 32 | 38 | 37 | 18 | 16 | 7 |
| b1100 v b0900 | 40 | 73.8% | 26 | 7 | 0 | 7 | 97 | 87 / 1948 | 103 / 2479 | 27 | 37 | 30 | 9 | 6 | 4 |

Cap draws are games that hit the ply cap; they score half a point and are shown apart from real draws.

## Bots (over the games from the start positions; held-out games are not counted)

| Bot | Games | Moves | Avg loss clamped | Avg loss unclamped | Hang games (coach tag) | Line-based | Threat games | Trade games | Exchange games | Missed fork or skewer games | Fork or skewer chances (reported only) | Fork or skewer missed (reported only) | Pin or discovered games | Mate-in-1 chances | Missed | Miss rate |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| b0100 | 80 | 8366 | 251 | 10273 | 66 | 80 | 68 | 26 | 15 | 13 | 22 | 17 | 5 | 12 | 12 | 100.0% |
| b0200 | 80 | 7188 | 244 | 9345 | 66 | 80 | 72 | 55 | 12 | 16 | 24 | 24 | 7 | 229 | 224 | 97.8% |
| b0300 | 80 | 7291 | 191 | 6907 | 60 | 78 | 71 | 56 | 11 | 12 | 15 | 13 | 5 | 129 | 119 | 92.2% |
| b0400 | 80 | 5066 | 160 | 3809 | 73 | 80 | 58 | 35 | 9 | 9 | 15 | 11 | 1 | 42 | 20 | 47.6% |
| b0500 | 80 | 5531 | 145 | 3077 | 75 | 79 | 61 | 34 | 11 | 1 | 8 | 1 | 1 | 24 | 13 | 54.2% |
| b0600 | 80 | 4350 | 131 | 2707 | 77 | 79 | 61 | 25 | 7 | 5 | 9 | 5 | 1 | 34 | 14 | 41.2% |
| b0700 | 80 | 4385 | 122 | 2387 | 76 | 80 | 52 | 21 | 8 | 3 | 7 | 3 | 3 | 35 | 8 | 22.9% |
| b0800 | 80 | 4083 | 112 | 1938 | 70 | 77 | 35 | 22 | 6 | 7 | 13 | 7 | 0 | 43 | 12 | 27.9% |
| b0900 | 80 | 4153 | 100 | 2132 | 69 | 75 | 37 | 29 | 11 | 7 | 12 | 7 | 1 | 47 | 15 | 31.9% |
| b1000 | 80 | 3467 | 104 | 2141 | 69 | 78 | 38 | 13 | 3 | 3 | 6 | 3 | 1 | 46 | 15 | 32.6% |
| b1100 | 80 | 3698 | 93 | 1950 | 59 | 66 | 25 | 15 | 7 | 2 | 13 | 2 | 3 | 48 | 13 | 27.1% |
| b1200 | 40 | 1429 | 86 | 1736 | 20 | 37 | 18 | 11 | 5 | 2 | 2 | 2 | 2 | 38 | 5 | 13.2% |
| b1300 | 80 | 4473 | 83 | 2235 | 62 | 71 | 37 | 19 | 5 | 4 | 17 | 4 | 8 | 36 | 3 | 8.3% |
| b1400 | 40 | 2724 | 73 | 2306 | 6 | 16 | 11 | 6 | 0 | 3 | 10 | 3 | 0 | 25 | 5 | 20.0% |

## Label rates (the coach's tags on bot moves, good and bad: moves per 100 bot moves, then [games with at least one])

| Bot | activeKing | allowMate | backRank | castleLost | castles | centerPawn | develops | discovered | exchange | forcesMate | fork | hang | kingCenter | kingUp | mateDone | mateThreat | missedDiscovered | missedExchange | missedFork | missedFree | missedMate | missedPin | missedRemove | missedSkewer | opposition | oppositionWin | passer | passerAllowed | pin | pushPasser | removeDefender | saves | shield | skewer | stalemate | stopsMate | threat | trade | twice | undeveloped | win-discovered | win-exchange | win-fork | win-free | win-material | win-pin | win-removeDefender | win-skewer |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| b0100 | 0.0 [0] | 9.1 [77] | 0.2 [5] | 0.1 [7] | 0.0 [2] | 0.0 [2] | 0.1 [6] | 0.0 [3] | 0.3 [15] | 0.1 [3] | 0.3 [17] | 2.5 [66] | 0.0 [1] | 4.4 [30] | 0.0 [0] | 0.5 [21] | 0.0 [1] | 0.2 [12] | 0.2 [11] | 7.5 [79] | 0.5 [10] | 0.0 [0] | 0.3 [18] | 0.0 [3] | 0.1 [3] | 0.0 [3] | 0.3 [7] | 3.1 [59] | 0.0 [2] | 0.2 [10] | 0.4 [24] | 1.1 [49] | 0.0 [0] | 0.0 [3] | 0.0 [0] | 0.7 [31] | 3.3 [68] | 0.4 [26] | 0.0 [1] | 0.0 [1] | 0.0 [2] | 0.1 [7] | 0.1 [5] | 2.4 [60] | 4.2 [68] | 0.0 [1] | 0.1 [7] | 0.0 [0] |
| b0200 | 0.0 [3] | 1.2 [30] | 0.1 [3] | 0.1 [6] | 0.0 [0] | 0.0 [1] | 0.1 [8] | 0.0 [3] | 0.2 [12] | 11.3 [44] | 0.2 [10] | 2.4 [66] | 0.0 [1] | 3.5 [34] | 0.1 [5] | 0.2 [10] | 0.0 [2] | 0.3 [14] | 0.3 [15] | 7.9 [76] | 5.7 [50] | 0.0 [2] | 0.4 [20] | 0.0 [2] | 0.1 [3] | 0.4 [14] | 2.3 [41] | 0.7 [23] | 0.1 [4] | 2.1 [43] | 0.3 [16] | 2.6 [61] | 0.0 [0] | 0.1 [5] | 0.2 [17] | 0.1 [4] | 4.7 [72] | 1.1 [55] | 0.0 [1] | 0.0 [2] | 0.0 [1] | 0.1 [8] | 0.0 [0] | 2.6 [63] | 3.5 [56] | 0.1 [3] | 0.1 [6] | 0.0 [0] |
| b0300 | 0.0 [2] | 0.4 [17] | 0.1 [2] | 0.1 [6] | 0.0 [0] | 0.0 [2] | 0.1 [9] | 0.0 [2] | 0.2 [11] | 11.2 [50] | 0.1 [7] | 1.9 [60] | 0.0 [1] | 3.6 [39] | 0.1 [10] | 0.1 [8] | 0.0 [1] | 0.1 [6] | 0.2 [10] | 4.3 [75] | 4.0 [55] | 0.0 [2] | 0.3 [17] | 0.0 [2] | 0.0 [1] | 0.3 [9] | 3.7 [50] | 0.2 [11] | 0.1 [3] | 4.1 [54] | 0.2 [8] | 2.2 [57] | 0.0 [2] | 0.0 [3] | 0.2 [15] | 0.0 [2] | 3.4 [71] | 1.5 [56] | 0.0 [1] | 0.0 [0] | 0.0 [0] | 0.1 [5] | 0.0 [2] | 2.2 [56] | 5.1 [58] | 0.0 [1] | 0.0 [2] | 0.0 [0] |
| b0400 | 0.0 [0] | 1.7 [28] | 0.2 [7] | 0.0 [0] | 0.1 [3] | 0.0 [2] | 0.3 [13] | 0.0 [0] | 0.2 [9] | 1.6 [27] | 0.1 [4] | 5.7 [73] | 0.0 [0] | 7.3 [47] | 0.4 [22] | 0.2 [5] | 0.0 [2] | 0.1 [3] | 0.2 [7] | 3.8 [66] | 1.3 [33] | 0.1 [3] | 0.2 [7] | 0.0 [2] | 0.0 [0] | 0.7 [18] | 0.7 [19] | 1.4 [34] | 0.0 [1] | 5.1 [43] | 0.3 [12] | 3.7 [64] | 0.0 [2] | 0.0 [1] | 0.0 [0] | 0.3 [11] | 2.9 [58] | 0.8 [35] | 0.0 [0] | 0.0 [1] | 0.1 [4] | 0.3 [15] | 0.0 [1] | 7.4 [75] | 8.5 [62] | 0.0 [1] | 0.4 [16] | 0.1 [3] |
| b0500 | 0.0 [0] | 2.0 [43] | 0.1 [6] | 0.0 [2] | 0.1 [3] | 0.0 [2] | 0.3 [16] | 0.0 [0] | 0.2 [11] | 0.3 [10] | 0.1 [8] | 5.2 [75] | 0.0 [2] | 9.2 [51] | 0.2 [11] | 0.1 [4] | 0.0 [0] | 0.1 [3] | 0.0 [1] | 3.4 [70] | 0.6 [19] | 0.0 [2] | 0.1 [4] | 0.0 [0] | 0.0 [0] | 0.8 [23] | 0.1 [5] | 1.8 [41] | 0.0 [1] | 2.1 [37] | 0.3 [14] | 2.0 [53] | 0.0 [0] | 0.0 [1] | 0.0 [0] | 0.3 [14] | 2.7 [61] | 0.7 [34] | 0.0 [1] | 0.0 [0] | 0.0 [1] | 0.3 [10] | 0.1 [5] | 7.9 [75] | 7.7 [61] | 0.0 [1] | 0.2 [9] | 0.0 [1] |
| b0600 | 0.0 [0] | 1.0 [30] | 0.1 [4] | 0.0 [0] | 0.2 [8] | 0.1 [4] | 0.5 [19] | 0.0 [0] | 0.2 [7] | 2.1 [29] | 0.1 [6] | 5.9 [77] | 0.0 [0] | 6.5 [41] | 0.4 [19] | 0.1 [3] | 0.0 [0] | 0.1 [3] | 0.1 [4] | 2.8 [61] | 1.2 [27] | 0.0 [0] | 0.1 [5] | 0.0 [1] | 0.0 [2] | 1.1 [22] | 0.6 [15] | 1.1 [29] | 0.0 [1] | 6.4 [47] | 0.3 [8] | 4.0 [63] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.2 [6] | 2.4 [61] | 0.7 [25] | 0.0 [0] | 0.0 [0] | 0.0 [1] | 0.3 [12] | 0.1 [4] | 7.5 [70] | 9.8 [63] | 0.1 [2] | 0.2 [7] | 0.0 [0] |
| b0700 | 0.0 [0] | 1.2 [27] | 0.1 [6] | 0.0 [1] | 0.1 [5] | 0.0 [1] | 0.3 [13] | 0.0 [1] | 0.2 [8] | 1.6 [29] | 0.1 [3] | 5.6 [76] | 0.0 [0] | 6.2 [41] | 0.6 [27] | 0.0 [2] | 0.0 [0] | 0.0 [1] | 0.1 [3] | 3.1 [62] | 0.8 [21] | 0.0 [0] | 0.1 [3] | 0.0 [0] | 0.0 [0] | 0.9 [18] | 0.5 [15] | 0.8 [24] | 0.0 [2] | 5.9 [36] | 0.2 [8] | 4.0 [65] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.2 [5] | 2.4 [52] | 0.6 [21] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.2 [10] | 0.1 [3] | 7.5 [73] | 7.9 [59] | 0.1 [4] | 0.3 [11] | 0.0 [1] |
| b0800 | 0.0 [1] | 1.1 [33] | 0.0 [2] | 0.0 [0] | 0.2 [10] | 0.0 [2] | 0.7 [25] | 0.0 [0] | 0.1 [6] | 2.2 [27] | 0.1 [5] | 4.4 [70] | 0.0 [1] | 5.7 [29] | 0.8 [31] | 0.1 [3] | 0.0 [0] | 0.1 [3] | 0.2 [7] | 4.0 [73] | 0.4 [16] | 0.0 [2] | 0.2 [9] | 0.0 [0] | 0.0 [1] | 1.1 [17] | 0.6 [12] | 0.6 [16] | 0.0 [0] | 3.1 [31] | 0.2 [7] | 4.7 [71] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.3 [12] | 1.3 [35] | 0.6 [22] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.1 [6] | 0.1 [6] | 7.0 [73] | 7.6 [64] | 0.0 [1] | 0.4 [15] | 0.0 [0] |
| b0900 | 0.0 [0] | 0.7 [23] | 0.0 [2] | 0.0 [1] | 0.1 [5] | 0.0 [2] | 0.4 [15] | 0.0 [0] | 0.3 [11] | 3.1 [35] | 0.1 [4] | 4.1 [69] | 0.0 [0] | 5.6 [34] | 0.8 [32] | 0.1 [4] | 0.0 [2] | 0.0 [1] | 0.1 [5] | 3.2 [58] | 0.8 [21] | 0.0 [0] | 0.1 [4] | 0.0 [2] | 0.0 [1] | 0.6 [11] | 0.5 [14] | 0.5 [20] | 0.0 [1] | 4.8 [32] | 0.0 [2] | 4.6 [67] | 0.0 [1] | 0.0 [0] | 0.0 [0] | 0.5 [12] | 1.3 [37] | 0.7 [29] | 0.0 [0] | 0.0 [1] | 0.0 [1] | 0.3 [14] | 0.1 [5] | 7.0 [68] | 10.1 [67] | 0.2 [6] | 0.2 [7] | 0.0 [0] |
| b1000 | 0.0 [0] | 1.2 [30] | 0.1 [4] | 0.0 [1] | 0.4 [15] | 0.0 [1] | 1.0 [32] | 0.0 [0] | 0.1 [3] | 2.2 [31] | 0.2 [8] | 5.0 [69] | 0.1 [2] | 2.9 [22] | 0.9 [30] | 0.1 [3] | 0.0 [0] | 0.1 [2] | 0.1 [3] | 2.6 [46] | 0.6 [12] | 0.0 [1] | 0.2 [6] | 0.0 [0] | 0.0 [1] | 0.2 [6] | 0.3 [6] | 0.6 [17] | 0.0 [1] | 3.0 [20] | 0.4 [12] | 6.9 [71] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.4 [11] | 1.4 [38] | 0.4 [13] | 0.0 [0] | 0.0 [0] | 0.1 [2] | 0.3 [10] | 0.1 [3] | 6.1 [71] | 7.2 [63] | 0.1 [4] | 0.2 [8] | 0.0 [0] |
| b1100 | 0.0 [0] | 0.9 [25] | 0.1 [3] | 0.0 [1] | 0.3 [10] | 0.1 [2] | 0.6 [23] | 0.0 [0] | 0.2 [7] | 2.7 [33] | 0.2 [5] | 3.9 [59] | 0.0 [0] | 4.5 [25] | 0.9 [35] | 0.1 [2] | 0.0 [1] | 0.2 [6] | 0.1 [2] | 2.0 [49] | 0.5 [14] | 0.1 [2] | 0.1 [3] | 0.0 [0] | 0.0 [0] | 0.4 [6] | 0.3 [6] | 0.4 [12] | 0.1 [3] | 2.6 [23] | 0.2 [7] | 6.2 [72] | 0.0 [1] | 0.0 [0] | 0.0 [0] | 0.5 [12] | 1.0 [25] | 0.4 [15] | 0.0 [0] | 0.0 [0] | 0.0 [1] | 0.3 [12] | 0.3 [10] | 7.3 [75] | 7.2 [62] | 0.1 [3] | 0.2 [5] | 0.0 [0] |
| b1200 | 0.0 [0] | 0.4 [5] | 0.0 [0] | 0.0 [0] | 0.3 [5] | 0.1 [1] | 0.9 [12] | 0.1 [1] | 0.3 [5] | 7.0 [29] | 0.4 [6] | 2.1 [20] | 0.0 [0] | 0.3 [3] | 2.3 [33] | 0.1 [1] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 2.3 [22] | 0.8 [10] | 0.0 [0] | 0.2 [2] | 0.1 [2] | 0.0 [0] | 0.0 [0] | 0.5 [6] | 0.1 [2] | 0.1 [1] | 1.2 [10] | 0.1 [2] | 8.0 [36] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.3 [3] | 1.4 [18] | 0.8 [11] | 0.0 [0] | 0.0 [0] | 0.2 [3] | 0.3 [5] | 0.0 [0] | 8.6 [35] | 7.4 [31] | 0.2 [2] | 0.1 [2] | 0.0 [0] |
| b1300 | 0.0 [0] | 1.7 [33] | 0.1 [4] | 0.0 [2] | 0.4 [17] | 0.0 [0] | 0.8 [30] | 0.0 [2] | 0.1 [5] | 2.0 [32] | 0.2 [7] | 2.9 [62] | 0.0 [2] | 4.0 [19] | 0.7 [33] | 0.1 [5] | 0.0 [0] | 0.1 [3] | 0.1 [4] | 1.3 [38] | 0.1 [5] | 0.0 [2] | 0.1 [3] | 0.0 [0] | 0.0 [1] | 0.0 [0] | 0.1 [2] | 0.3 [11] | 0.2 [6] | 1.3 [24] | 0.2 [6] | 5.9 [74] | 0.0 [2] | 0.0 [0] | 0.0 [0] | 0.3 [9] | 1.1 [37] | 0.4 [19] | 0.0 [1] | 0.0 [0] | 0.0 [1] | 0.3 [14] | 0.3 [7] | 5.2 [67] | 6.0 [63] | 0.1 [4] | 0.2 [8] | 0.0 [1] |
| b1400 | 0.0 [0] | 0.1 [4] | 0.0 [1] | 0.0 [1] | 0.3 [8] | 0.0 [1] | 1.0 [25] | 0.0 [0] | 0.0 [0] | 4.1 [25] | 0.2 [5] | 0.3 [6] | 0.1 [2] | 1.4 [10] | 0.7 [19] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.1 [3] | 2.5 [31] | 0.7 [12] | 0.1 [2] | 0.1 [2] | 0.0 [0] | 0.0 [0] | 0.0 [1] | 0.5 [9] | 0.1 [3] | 0.0 [0] | 1.9 [12] | 0.1 [3] | 5.7 [33] | 0.0 [0] | 0.0 [1] | 0.0 [0] | 0.0 [1] | 0.6 [11] | 0.2 [6] | 0.0 [0] | 0.0 [0] | 0.1 [3] | 0.4 [8] | 0.2 [4] | 5.3 [39] | 6.8 [30] | 0.1 [4] | 0.1 [2] | 0.1 [2] |

Every game with its moves and per-move labels is in `games.jsonl` (kept gzipped outside the repo from now on).
