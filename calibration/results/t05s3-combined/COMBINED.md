# Calibration results: combined: t05s3-round1, t05s3-round2, t05s3-round3

Judged together from the saved per-move labels of 3 runs of one sitting. Each pair is taken from the run that played it most, and only when both bots are the same as in the final bots.json.

- b1300 v b1100: 40 games from t05s3-round1
- b1400 v b1300: 40 games from t05s3-round1
- b0300 v b0100: 40 games from t05s3-round1
- b0200 v b0100: 40 games from t05s3-round1
- b0800 v b0600: 40 games from t05s3-round2
- b0500 v b0300: 40 games from t05s3-round3
- b0600 v b0400: 40 games from t05s3-round3
- b0700 v b0500: 40 games from t05s3-round3
- b0400 v b0200: 40 games from t05s3-round3
- b0900 v b0700: 40 games from t05s3-round3
- b1100 v b0900: 40 games from t05s3-round3
- b1000 v b0800: 40 games from t05s3-round3
- b1200 v b1000: 40 games from t05s3-round3
- b1600 v b1400: 10 games from t05s3-round3
- b2000 v b1800: 10 games from t05s3-round3
- b2400 v b2200: 10 games from t05s3-round3
- b2800 v b2600: 10 games from t05s3-round3
- b0400 v b0200 (held out): 10 games from t05s3-round3
- b0800 v b0600 (held out): 10 games from t05s3-round3
- b1300 v b1100 (held out): 10 games from t05s3-round3

Left out:

- b0600 v b0400 from t05s3-round1 is left out: b0600 and b0400 changed afterwards
- b0700 v b0500 from t05s3-round1 is left out: b0700 and b0500 changed afterwards
- b0800 v b0600 from t05s3-round1 is left out: b0800 and b0600 changed afterwards
- b0900 v b0700 from t05s3-round1 is left out: b0900 and b0700 changed afterwards
- b0500 v b0300 from t05s3-round1 is left out: b0500 changed afterwards
- b0400 v b0200 from t05s3-round1 is left out: b0400 changed afterwards
- b1000 v b0800 from t05s3-round1 is left out: b1000 and b0800 changed afterwards
- b1100 v b0900 from t05s3-round1 is left out: b0900 changed afterwards
- b1200 v b1000 from t05s3-round1 is left out: b1000 changed afterwards
- b0600 v b0400 from t05s3-round2 is left out: b0400 changed afterwards
- b0500 v b0300 from t05s3-round2 is left out: b0500 changed afterwards
- b0700 v b0500 from t05s3-round2 is left out: b0500 changed afterwards
- b0400 v b0200 from t05s3-round2 is left out: b0400 changed afterwards
- b1000 v b0800 from t05s3-round2 is left out: b1000 changed afterwards
- b0900 v b0700 from t05s3-round2 is left out: b0900 changed afterwards
- b1100 v b0900 from t05s3-round2 is left out: b0900 changed afterwards


Status: combined. Games played: 590. Round: all. Started 2026-12-13T01:01:26.298Z.
Seed `t05`, ply cap 300, label depth 12, bots.json sha256 `1f1992e5636e` (the roster used is saved here as bots.json). Positions played: 20 of the 20 start positions and 5 of the 5 held-out positions (held-out games are reported and never counted), both colors.
Engines open at most at once: 2 (limit 2). Bot searches cut short by the safety cap: 0 (must be 0).
Average loss is per bot move in centipawns at depth 12. "Clamped" counts each move at most 1000 (this is the figure T05 compares); "unclamped" counts a mate-sized blunder at its full size.
Hang mark: the coach's own `hang` tag on the bot's move. "Line-based" is the earlier reading (the opponent's best line starts with a capture netting 3 or more, and the bot's evaluation fell 200 or more). Threat, trade and exchange are other coach tags; they do not count toward the mark.

## Marks (T05)

- MET: 300 v 100 scores 60.0% over 40 games (needs 60% or more) (score300)
- MET: 400 v 200 scores 71.3% over 40 games (needs 60% or more) (score400)
- MET: 500 v 300 scores 67.5% over 40 games (needs 60% or more) (score500)
- MET: 600 v 400 scores 60.0% over 40 games (needs 60% or more) (score600)
- MET: 700 v 500 scores 71.3% over 40 games (needs 60% or more) (score700)
- MET: 800 v 600 scores 72.5% over 40 games (needs 60% or more) (score800)
- MET: 900 v 700 scores 65.0% over 40 games (needs 60% or more) (score900)
- MET: 1000 v 800 scores 65.0% over 40 games (needs 60% or more) (score1000)
- MET: 1100 v 900 scores 81.3% over 40 games (needs 60% or more) (score1100)
- MET: 1200 v 1000 scores 93.8% over 40 games (needs 60% or more) (score1200)
- MET: 1300 v 1100 scores 73.8% over 40 games (needs 60% or more) (score1300)
- NOT MET: average loss per move, clamped (unclamped): 100 251 (10273), 200 254 (9314), 300 197 (7115), 400 172 (3354), 500 148 (2940), 600 132 (2590), 700 135 (2644), 800 112 (1983), 900 113 (2316), 1000 104 (1827), 1100 91 (1869), 1200 82 (1331), 1300 83 (2235). Does not drop at: 100 to 200, 600 to 700, 800 to 900, 1200 to 1300 (lossDrops)
- MET: the 1300 bot scores 31.3% against the 1400 bot over 40 games (needs 20% to 50%) (join)
- MET: the 400 bot hangs a piece (coach tag hang) in 36 of 40 games (needs 34 or more) (hang400)
- MET: the 500 bot hangs a piece (coach tag hang) in 38 of 40 games (needs 34 or more) (hang500)
- MET: the 600 bot hangs a piece (coach tag hang) in 39 of 40 games (needs 34 or more) (hang600)
- MET: the 700 bot hangs a piece (coach tag hang) in 38 of 40 games (needs 34 or more) (hang700)
- MET: the 800 bot hangs a piece (coach tag hang) in 32 of 40 games, fewer than the lowest of 400 to 700 (36) (fewerHang800)
- MET: the 900 bot hangs a piece (coach tag hang) in 33 of 40 games, fewer than the lowest of 400 to 700 (36) (fewerHang900)
- MET: the 1000 bot hangs a piece (coach tag hang) in 33 of 40 games, fewer than the lowest of 400 to 700 (36) (fewerHang1000)
- MET: the 1100 bot hangs a piece (coach tag hang) in 28 of 40 games, fewer than the lowest of 400 to 700 (36) (fewerHang1100)
- MET: the 800 to 1100 bots together miss a fork or skewer (coach tags missedFork, missedSkewer) on 17 of 45 chances (37.8%; a chance is a move tagged missedFork, missedSkewer, win-fork or win-skewer; needs 30% or more) (forkSkewer)
- MET: the 100 bot misses a mate in 1 in 12 of 12 chances (100.0%, needs 50% or more) (mate100)
- MET: the 200 bot misses a mate in 1 in 214 of 219 chances (97.7%, needs 50% or more) (mate200)
- MET: the 300 bot misses a mate in 1 in 118 of 127 chances (92.9%, needs 50% or more) (mate300)
- Overall: not met
- Reported, not counted: pin or discovered, the 1200 bot walks into one (coach tags pin, discovered) in 3 of 40 games (7.5%; the old goal was 25% or more; report only, not a mark)
- Reported, not counted: pin or discovered, the 1300 bot walks into one (coach tags pin, discovered) in 8 of 80 games (10.0%; the old goal was 25% or more; report only, not a mark)
- Reported, not counted: spot check 1600 v 1400: the 1600 bot scores 75.0% over 10 games (7 wins, 1 draws, 0 cap draws, 2 losses)
- Reported, not counted: spot check 2000 v 1800: the 2000 bot scores 90.0% over 10 games (8 wins, 2 draws, 0 cap draws, 0 losses)
- Reported, not counted: spot check 2400 v 2200: the 2400 bot scores 70.0% over 10 games (6 wins, 2 draws, 0 cap draws, 2 losses)
- Reported, not counted: spot check 2800 v 2600: the 2800 bot scores 85.0% over 10 games (7 wins, 3 draws, 0 cap draws, 0 losses)
- Reported, not counted: held out 400 v 200: the 400 bot scores 65.0% over 10 games, hangs a piece (coach tag) in 10 of them
- Reported, not counted: held out 800 v 600: the 800 bot scores 60.0% over 10 games, hangs a piece (coach tag) in 8 of them
- Reported, not counted: held out 1300 v 1100: the 1300 bot scores 40.0% over 10 games, hangs a piece (coach tag) in 8 of them
- Reported, not counted: hang games, mean per bot: 400 to 700 37.8, 800 to 1100 31.5 (of 40)
- Reported, not counted: fork or skewer, the 800 bot: missed 6 of 13 chances, and missed one in 6 of 80 games
- Reported, not counted: fork or skewer, the 900 bot: missed 6 of 15 chances, and missed one in 6 of 80 games
- Reported, not counted: fork or skewer, the 1000 bot: missed 3 of 6 chances, and missed one in 3 of 80 games
- Reported, not counted: fork or skewer, the 1100 bot: missed 2 of 11 chances, and missed one in 2 of 80 games

## Pairs

| Pair | Games | Score (strong bot) | W | D | Cap draws | L | Avg plies | Strong avg loss (clamped / unclamped) | Weak avg loss (clamped / unclamped) | Strong hang games (coach tag) | Weak hang games (coach tag) | Strong line-based | Strong threat | Strong trade | Strong exchange |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| b1300 v b1100 | 40 | 73.8% | 28 | 3 | 0 | 9 | 88 | 83 / 1482 | 98 / 1952 | 30 | 32 | 33 | 17 | 9 | 2 |
| b1400 v b1300 | 40 | 68.8% | 20 | 9 | 6 | 5 | 136 | 73 / 2306 | 84 / 2722 | 6 | 32 | 16 | 11 | 6 | 0 |
| b0300 v b0100 | 40 | 60.0% | 8 | 18 | 14 | 0 | 197 | 224 / 9852 | 223 / 8931 | 34 | 28 | 40 | 37 | 30 | 4 |
| b0200 v b0100 | 40 | 55.0% | 4 | 23 | 13 | 0 | 222 | 278 / 12239 | 276 / 11464 | 34 | 38 | 40 | 37 | 32 | 9 |
| b0800 v b0600 | 40 | 72.5% | 23 | 12 | 0 | 5 | 102 | 113 / 1702 | 126 / 2306 | 32 | 38 | 37 | 18 | 11 | 4 |
| b0500 v b0300 | 40 | 67.5% | 15 | 20 | 4 | 1 | 145 | 150 / 3029 | 160 / 3387 | 38 | 29 | 39 | 27 | 15 | 8 |
| b0600 v b0400 | 40 | 60.0% | 16 | 16 | 0 | 8 | 106 | 138 / 2860 | 140 / 2908 | 39 | 37 | 39 | 28 | 15 | 4 |
| b0700 v b0500 | 40 | 71.3% | 21 | 15 | 0 | 4 | 112 | 136 / 2592 | 146 / 2826 | 38 | 38 | 40 | 26 | 12 | 1 |
| b0400 v b0200 | 40 | 71.3% | 18 | 20 | 1 | 1 | 128 | 199 / 3725 | 213 / 4241 | 36 | 32 | 40 | 35 | 19 | 4 |
| b0900 v b0700 | 40 | 65.0% | 22 | 7 | 1 | 10 | 90 | 124 / 2523 | 133 / 2709 | 33 | 36 | 38 | 13 | 8 | 5 |
| b1100 v b0900 | 40 | 81.3% | 28 | 9 | 0 | 3 | 97 | 84 / 1795 | 102 / 2124 | 28 | 36 | 32 | 15 | 6 | 2 |
| b1000 v b0800 | 40 | 65.0% | 21 | 10 | 0 | 9 | 105 | 100 / 1867 | 111 / 2255 | 33 | 35 | 37 | 18 | 9 | 2 |
| b1200 v b1000 | 40 | 93.8% | 37 | 1 | 0 | 2 | 74 | 82 / 1331 | 110 / 1772 | 20 | 36 | 34 | 20 | 7 | 4 |
| b1600 v b1400 | 10 | 75.0% | 7 | 1 | 0 | 2 | 112 | 120 / 6079 | 125 / 6107 | 1 | 2 | 7 | 2 | 3 | 2 |
| b2000 v b1800 | 10 | 90.0% | 8 | 2 | 0 | 0 | 111 | 45 / 753 | 59 / 1129 | 0 | 0 | 1 | 0 | 0 | 0 |
| b2400 v b2200 | 10 | 70.0% | 6 | 2 | 0 | 2 | 138 | 41 / 1324 | 44 / 1187 | 0 | 0 | 1 | 2 | 0 | 2 |
| b2800 v b2600 | 10 | 85.0% | 7 | 3 | 0 | 0 | 115 | 20 / 358 | 33 / 1059 | 0 | 2 | 0 | 0 | 0 | 0 |
| b0400 v b0200 (held out) | 10 | 65.0% | 3 | 6 | 1 | 0 | 162 | 167 / 3690 | 176 / 4190 | 10 | 8 | 10 | 9 | 6 | 0 |
| b0800 v b0600 (held out) | 10 | 60.0% | 5 | 2 | 0 | 3 | 78 | 136 / 1644 | 145 / 2667 | 8 | 10 | 9 | 5 | 1 | 2 |
| b1300 v b1100 (held out) | 10 | 40.0% | 4 | 0 | 0 | 6 | 79 | 103 / 2344 | 97 / 2332 | 8 | 7 | 9 | 3 | 2 | 0 |

Cap draws are games that hit the ply cap; they score half a point and are shown apart from real draws.

## Bots (over the games from the start positions; held-out games are not counted)

| Bot | Games | Moves | Avg loss clamped | Avg loss unclamped | Hang games (coach tag) | Line-based | Threat games | Trade games | Exchange games | Missed fork or skewer games | Fork or skewer chances (reported only) | Fork or skewer missed (reported only) | Pin or discovered games | Mate-in-1 chances | Missed | Miss rate |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| b0100 | 80 | 8366 | 251 | 10273 | 66 | 80 | 68 | 26 | 15 | 13 | 22 | 17 | 5 | 12 | 12 | 100.0% |
| b0200 | 80 | 7003 | 254 | 9314 | 66 | 80 | 72 | 53 | 13 | 20 | 31 | 30 | 6 | 219 | 214 | 97.7% |
| b0300 | 80 | 6839 | 197 | 7115 | 63 | 78 | 71 | 57 | 10 | 12 | 15 | 13 | 5 | 127 | 118 | 92.9% |
| b0400 | 80 | 4696 | 172 | 3354 | 73 | 80 | 59 | 32 | 7 | 7 | 12 | 9 | 0 | 42 | 16 | 38.1% |
| b0500 | 80 | 5142 | 148 | 2940 | 76 | 79 | 57 | 32 | 11 | 4 | 15 | 4 | 2 | 34 | 15 | 44.1% |
| b0600 | 80 | 4158 | 132 | 2590 | 77 | 79 | 61 | 25 | 7 | 6 | 10 | 6 | 1 | 32 | 11 | 34.4% |
| b0700 | 80 | 4039 | 135 | 2644 | 74 | 80 | 56 | 22 | 5 | 3 | 8 | 3 | 2 | 39 | 8 | 20.5% |
| b0800 | 80 | 4145 | 112 | 1983 | 67 | 76 | 38 | 19 | 6 | 6 | 13 | 6 | 0 | 44 | 12 | 27.3% |
| b0900 | 80 | 3746 | 113 | 2316 | 69 | 77 | 30 | 19 | 6 | 6 | 15 | 6 | 1 | 39 | 14 | 35.9% |
| b1000 | 80 | 3590 | 104 | 1827 | 69 | 77 | 38 | 18 | 6 | 3 | 6 | 3 | 1 | 33 | 10 | 30.3% |
| b1100 | 80 | 3701 | 91 | 1869 | 60 | 68 | 31 | 15 | 5 | 2 | 11 | 2 | 3 | 45 | 8 | 17.8% |
| b1200 | 40 | 1497 | 82 | 1331 | 20 | 34 | 20 | 7 | 4 | 1 | 6 | 1 | 3 | 42 | 5 | 11.9% |
| b1300 | 80 | 4473 | 83 | 2235 | 62 | 71 | 37 | 19 | 5 | 4 | 17 | 4 | 8 | 36 | 3 | 8.3% |
| b1400 | 50 | 3283 | 82 | 2953 | 8 | 24 | 13 | 7 | 3 | 4 | 12 | 4 | 0 | 27 | 5 | 18.5% |
| b1600 | 10 | 561 | 120 | 6079 | 1 | 7 | 2 | 3 | 2 | 3 | 5 | 3 | 1 | 7 | 0 | 0.0% |
| b1800 | 10 | 551 | 59 | 1129 | 0 | 6 | 6 | 2 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | n/a |
| b2000 | 10 | 556 | 45 | 753 | 0 | 1 | 0 | 0 | 0 | 1 | 1 | 1 | 1 | 11 | 3 | 27.3% |
| b2200 | 10 | 688 | 44 | 1187 | 0 | 4 | 1 | 0 | 2 | 0 | 1 | 0 | 1 | 3 | 1 | 33.3% |
| b2400 | 10 | 689 | 41 | 1324 | 0 | 1 | 2 | 0 | 2 | 0 | 0 | 0 | 0 | 8 | 2 | 25.0% |
| b2600 | 10 | 575 | 33 | 1059 | 2 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | n/a |
| b2800 | 10 | 579 | 20 | 358 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 23 | 16 | 69.6% |

## Label rates (the coach's tags on bot moves, good and bad: moves per 100 bot moves, then [games with at least one])

| Bot | activeKing | allowMate | backRank | castleLost | castles | centerPawn | develops | discovered | exchange | forcesMate | fork | hang | kingCenter | kingUp | mateDone | mateThreat | missedDiscovered | missedExchange | missedFork | missedFree | missedMate | missedPin | missedRemove | missedSkewer | opposition | oppositionWin | passer | passerAllowed | pin | pushPasser | removeDefender | saves | shield | skewer | stalemate | stopsMate | threat | trade | twice | undeveloped | win-discovered | win-exchange | win-fork | win-free | win-material | win-pin | win-removeDefender | win-skewer |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| b0100 | 0.0 [0] | 9.1 [77] | 0.2 [5] | 0.1 [7] | 0.0 [2] | 0.0 [2] | 0.1 [6] | 0.0 [3] | 0.3 [15] | 0.1 [3] | 0.3 [17] | 2.5 [66] | 0.0 [1] | 4.4 [30] | 0.0 [0] | 0.5 [21] | 0.0 [1] | 0.2 [12] | 0.2 [11] | 7.5 [79] | 0.5 [10] | 0.0 [0] | 0.3 [18] | 0.0 [3] | 0.1 [3] | 0.0 [3] | 0.3 [7] | 3.1 [59] | 0.0 [2] | 0.2 [10] | 0.4 [24] | 1.1 [49] | 0.0 [0] | 0.0 [3] | 0.0 [0] | 0.7 [31] | 3.3 [68] | 0.4 [26] | 0.0 [1] | 0.0 [1] | 0.0 [2] | 0.1 [7] | 0.1 [5] | 2.4 [60] | 4.2 [68] | 0.0 [1] | 0.1 [7] | 0.0 [0] |
| b0200 | 0.1 [4] | 1.3 [30] | 0.0 [2] | 0.1 [6] | 0.0 [0] | 0.0 [1] | 0.1 [8] | 0.0 [3] | 0.2 [13] | 10.8 [41] | 0.2 [11] | 2.7 [66] | 0.0 [1] | 3.1 [36] | 0.1 [5] | 0.2 [11] | 0.0 [2] | 0.3 [15] | 0.4 [19] | 8.6 [76] | 5.4 [47] | 0.0 [1] | 0.4 [21] | 0.0 [2] | 0.0 [2] | 0.4 [13] | 2.2 [41] | 0.8 [27] | 0.0 [3] | 2.0 [43] | 0.4 [20] | 2.6 [59] | 0.0 [0] | 0.1 [6] | 0.2 [17] | 0.0 [2] | 4.8 [72] | 1.1 [53] | 0.0 [1] | 0.0 [2] | 0.0 [1] | 0.1 [8] | 0.0 [1] | 2.5 [62] | 3.7 [57] | 0.1 [3] | 0.1 [4] | 0.0 [0] |
| b0300 | 0.0 [2] | 0.5 [22] | 0.1 [2] | 0.1 [6] | 0.0 [0] | 0.0 [2] | 0.1 [9] | 0.0 [2] | 0.1 [10] | 11.7 [45] | 0.1 [6] | 2.2 [63] | 0.0 [0] | 3.6 [36] | 0.1 [9] | 0.2 [9] | 0.0 [0] | 0.1 [8] | 0.2 [10] | 4.3 [75] | 4.1 [54] | 0.0 [2] | 0.3 [17] | 0.0 [2] | 0.0 [3] | 0.2 [11] | 3.7 [46] | 0.3 [13] | 0.1 [3] | 3.7 [47] | 0.2 [8] | 2.1 [54] | 0.0 [2] | 0.0 [2] | 0.2 [15] | 0.0 [1] | 3.6 [71] | 1.6 [57] | 0.0 [1] | 0.0 [0] | 0.0 [0] | 0.1 [6] | 0.0 [2] | 2.3 [57] | 5.3 [56] | 0.0 [1] | 0.0 [2] | 0.0 [0] |
| b0400 | 0.0 [0] | 1.4 [25] | 0.1 [6] | 0.0 [1] | 0.1 [3] | 0.0 [2] | 0.3 [12] | 0.0 [0] | 0.2 [7] | 1.3 [28] | 0.2 [9] | 6.5 [73] | 0.0 [0] | 7.2 [47] | 0.6 [26] | 0.1 [7] | 0.0 [0] | 0.2 [7] | 0.1 [5] | 4.6 [70] | 1.3 [26] | 0.0 [2] | 0.2 [8] | 0.0 [2] | 0.0 [1] | 0.9 [18] | 0.7 [19] | 1.5 [33] | 0.0 [0] | 5.0 [47] | 0.3 [12] | 4.0 [63] | 0.0 [2] | 0.0 [0] | 0.0 [0] | 0.2 [8] | 3.6 [59] | 0.8 [32] | 0.0 [0] | 0.0 [1] | 0.1 [4] | 0.4 [18] | 0.0 [0] | 7.5 [73] | 7.5 [57] | 0.0 [1] | 0.3 [13] | 0.1 [3] |
| b0500 | 0.0 [0] | 1.8 [41] | 0.1 [4] | 0.0 [1] | 0.1 [4] | 0.0 [2] | 0.3 [16] | 0.0 [0] | 0.2 [11] | 0.7 [20] | 0.2 [11] | 5.7 [76] | 0.0 [2] | 8.5 [47] | 0.4 [18] | 0.1 [1] | 0.0 [1] | 0.0 [1] | 0.1 [4] | 3.8 [67] | 0.7 [22] | 0.0 [2] | 0.1 [3] | 0.0 [0] | 0.0 [0] | 1.0 [26] | 0.2 [9] | 1.3 [40] | 0.0 [2] | 2.9 [36] | 0.4 [17] | 2.6 [59] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.2 [9] | 2.5 [57] | 0.7 [32] | 0.0 [1] | 0.0 [0] | 0.0 [0] | 0.2 [9] | 0.2 [8] | 7.7 [74] | 7.3 [68] | 0.0 [1] | 0.2 [10] | 0.0 [1] |
| b0600 | 0.0 [0] | 1.0 [28] | 0.1 [3] | 0.0 [0] | 0.2 [8] | 0.1 [4] | 0.5 [20] | 0.0 [0] | 0.2 [7] | 2.3 [29] | 0.1 [5] | 6.0 [77] | 0.0 [0] | 6.1 [38] | 0.5 [20] | 0.1 [3] | 0.0 [0] | 0.0 [2] | 0.1 [5] | 2.9 [59] | 1.1 [24] | 0.0 [0] | 0.1 [3] | 0.0 [1] | 0.0 [2] | 1.3 [25] | 0.6 [13] | 1.1 [29] | 0.0 [1] | 6.4 [43] | 0.2 [8] | 3.9 [62] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.2 [5] | 2.5 [61] | 0.7 [25] | 0.0 [0] | 0.0 [0] | 0.0 [1] | 0.3 [11] | 0.1 [4] | 7.8 [69] | 10.8 [63] | 0.0 [1] | 0.2 [7] | 0.0 [0] |
| b0700 | 0.0 [0] | 1.2 [28] | 0.1 [4] | 0.0 [2] | 0.1 [3] | 0.0 [1] | 0.3 [13] | 0.0 [1] | 0.1 [5] | 2.4 [35] | 0.1 [5] | 6.1 [74] | 0.0 [0] | 5.0 [32] | 0.7 [30] | 0.1 [3] | 0.0 [1] | 0.0 [1] | 0.1 [3] | 3.2 [62] | 0.8 [24] | 0.0 [0] | 0.1 [6] | 0.0 [0] | 0.0 [1] | 0.7 [15] | 0.5 [12] | 1.2 [29] | 0.0 [1] | 5.7 [38] | 0.2 [8] | 4.9 [64] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.1 [4] | 2.6 [56] | 0.7 [22] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.3 [13] | 0.1 [4] | 7.9 [73] | 7.4 [63] | 0.1 [3] | 0.3 [11] | 0.0 [1] |
| b0800 | 0.0 [1] | 1.0 [28] | 0.1 [4] | 0.0 [0] | 0.3 [12] | 0.0 [2] | 0.7 [25] | 0.0 [0] | 0.1 [6] | 2.6 [26] | 0.2 [8] | 4.2 [67] | 0.0 [0] | 5.9 [32] | 0.7 [31] | 0.1 [3] | 0.0 [0] | 0.0 [1] | 0.1 [5] | 3.9 [66] | 0.4 [15] | 0.0 [2] | 0.2 [9] | 0.0 [1] | 0.0 [1] | 0.9 [15] | 0.6 [14] | 0.8 [24] | 0.0 [0] | 3.7 [35] | 0.2 [9] | 4.8 [71] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.3 [11] | 1.4 [38] | 0.6 [19] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.3 [11] | 0.2 [7] | 7.1 [74] | 8.0 [63] | 0.0 [1] | 0.4 [14] | 0.0 [0] |
| b0900 | 0.0 [0] | 1.2 [30] | 0.1 [3] | 0.0 [1] | 0.2 [8] | 0.1 [2] | 0.5 [19] | 0.0 [0] | 0.2 [6] | 2.2 [27] | 0.0 [0] | 4.2 [69] | 0.0 [1] | 5.4 [28] | 0.6 [24] | 0.1 [5] | 0.0 [0] | 0.1 [3] | 0.1 [4] | 4.1 [62] | 0.6 [15] | 0.1 [2] | 0.1 [2] | 0.1 [2] | 0.0 [1] | 0.8 [14] | 0.7 [13] | 1.1 [25] | 0.0 [1] | 2.7 [23] | 0.2 [5] | 6.0 [71] | 0.0 [1] | 0.0 [1] | 0.0 [0] | 0.5 [12] | 1.2 [30] | 0.6 [19] | 0.0 [0] | 0.0 [0] | 0.1 [2] | 0.3 [12] | 0.2 [7] | 6.2 [70] | 6.8 [62] | 0.1 [4] | 0.4 [14] | 0.0 [1] |
| b1000 | 0.0 [0] | 0.8 [23] | 0.1 [5] | 0.1 [3] | 0.4 [13] | 0.0 [0] | 1.1 [34] | 0.0 [0] | 0.2 [6] | 2.6 [24] | 0.2 [7] | 4.7 [69] | 0.0 [1] | 3.3 [22] | 0.6 [23] | 0.1 [4] | 0.0 [1] | 0.1 [2] | 0.1 [3] | 3.0 [59] | 0.5 [15] | 0.1 [2] | 0.1 [5] | 0.0 [0] | 0.0 [0] | 0.3 [4] | 0.2 [6] | 0.6 [19] | 0.0 [1] | 2.7 [27] | 0.3 [10] | 5.5 [68] | 0.0 [0] | 0.0 [1] | 0.0 [0] | 0.6 [16] | 1.3 [38] | 0.5 [18] | 0.0 [0] | 0.0 [0] | 0.1 [3] | 0.4 [11] | 0.1 [2] | 6.9 [75] | 8.0 [62] | 0.1 [3] | 0.3 [9] | 0.0 [1] |
| b1100 | 0.0 [0] | 0.7 [20] | 0.1 [3] | 0.0 [1] | 0.3 [11] | 0.1 [2] | 0.6 [22] | 0.0 [0] | 0.1 [5] | 2.7 [32] | 0.2 [5] | 3.8 [60] | 0.0 [0] | 3.9 [23] | 0.9 [35] | 0.0 [0] | 0.1 [2] | 0.1 [4] | 0.1 [2] | 2.2 [46] | 0.7 [19] | 0.1 [2] | 0.2 [6] | 0.0 [0] | 0.0 [0] | 0.3 [5] | 0.2 [7] | 0.4 [11] | 0.1 [3] | 2.9 [21] | 0.2 [7] | 6.4 [71] | 0.0 [1] | 0.0 [0] | 0.0 [0] | 0.4 [9] | 1.3 [31] | 0.4 [15] | 0.0 [0] | 0.0 [0] | 0.0 [1] | 0.3 [11] | 0.2 [8] | 7.8 [77] | 8.5 [62] | 0.2 [5] | 0.3 [7] | 0.0 [0] |
| b1200 | 0.0 [0] | 0.1 [2] | 0.1 [2] | 0.1 [1] | 0.3 [4] | 0.1 [1] | 0.9 [13] | 0.1 [1] | 0.3 [4] | 6.5 [32] | 0.1 [2] | 1.8 [20] | 0.1 [1] | 0.8 [4] | 2.3 [35] | 0.0 [0] | 0.1 [1] | 0.0 [0] | 0.1 [1] | 3.1 [26] | 0.7 [9] | 0.1 [2] | 0.2 [3] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.3 [4] | 0.1 [2] | 1.4 [9] | 0.1 [1] | 8.6 [38] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.1 [2] | 1.9 [20] | 0.5 [7] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.4 [6] | 0.3 [4] | 7.8 [36] | 4.7 [29] | 0.0 [0] | 0.2 [3] | 0.1 [1] |
| b1300 | 0.0 [0] | 1.7 [33] | 0.1 [4] | 0.0 [2] | 0.4 [17] | 0.0 [0] | 0.8 [30] | 0.0 [2] | 0.1 [5] | 2.0 [32] | 0.2 [7] | 2.9 [62] | 0.0 [2] | 4.0 [19] | 0.7 [33] | 0.1 [5] | 0.0 [0] | 0.1 [3] | 0.1 [4] | 1.3 [38] | 0.1 [5] | 0.0 [2] | 0.1 [3] | 0.0 [0] | 0.0 [1] | 0.0 [0] | 0.1 [2] | 0.3 [11] | 0.2 [6] | 1.3 [24] | 0.2 [6] | 5.9 [74] | 0.0 [2] | 0.0 [0] | 0.0 [0] | 0.3 [9] | 1.1 [37] | 0.4 [19] | 0.0 [1] | 0.0 [0] | 0.0 [1] | 0.3 [14] | 0.3 [7] | 5.2 [67] | 6.0 [63] | 0.1 [4] | 0.2 [8] | 0.0 [1] |
| b1400 | 0.0 [0] | 0.5 [10] | 0.0 [1] | 0.1 [2] | 0.3 [11] | 0.1 [2] | 1.1 [31] | 0.0 [0] | 0.1 [3] | 3.9 [28] | 0.2 [7] | 0.3 [8] | 0.1 [2] | 1.4 [11] | 0.6 [21] | 0.0 [0] | 0.0 [1] | 0.1 [3] | 0.1 [4] | 2.4 [38] | 0.7 [15] | 0.1 [2] | 0.2 [5] | 0.0 [0] | 0.0 [0] | 0.1 [2] | 0.4 [9] | 0.2 [5] | 0.0 [0] | 1.6 [13] | 0.1 [4] | 5.5 [41] | 0.0 [0] | 0.0 [1] | 0.0 [1] | 0.1 [3] | 0.5 [13] | 0.2 [7] | 0.0 [0] | 0.0 [0] | 0.1 [3] | 0.5 [13] | 0.2 [5] | 4.9 [47] | 6.9 [38] | 0.1 [4] | 0.2 [4] | 0.1 [2] |
| b1600 | 0.0 [0] | 4.5 [3] | 0.2 [1] | 0.0 [0] | 0.4 [2] | 0.2 [1] | 0.4 [2] | 0.2 [1] | 0.4 [2] | 5.2 [7] | 0.2 [1] | 0.2 [1] | 0.0 [0] | 0.7 [1] | 1.2 [7] | 0.0 [0] | 0.0 [0] | 0.5 [2] | 0.4 [2] | 2.0 [6] | 1.1 [4] | 0.0 [0] | 0.4 [2] | 0.2 [1] | 0.0 [0] | 0.0 [0] | 0.2 [1] | 0.0 [0] | 0.0 [0] | 1.4 [5] | 0.4 [2] | 7.7 [9] | 0.2 [1] | 0.0 [0] | 0.0 [0] | 0.5 [2] | 0.4 [2] | 0.5 [3] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.2 [1] | 0.4 [2] | 4.1 [10] | 6.4 [8] | 0.2 [1] | 0.4 [2] | 0.0 [0] |
| b1800 | 0.0 [0] | 1.1 [5] | 0.0 [0] | 0.0 [0] | 0.7 [4] | 0.0 [0] | 1.6 [9] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 1.8 [2] | 0.0 [0] | 0.0 [0] | 0.2 [1] | 0.0 [0] | 0.0 [0] | 1.5 [7] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.2 [1] | 1.5 [2] | 0.4 [2] | 5.4 [9] | 0.0 [0] | 0.2 [1] | 0.0 [0] | 1.3 [3] | 1.6 [6] | 0.5 [2] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.5 [2] | 0.0 [0] | 4.2 [9] | 5.1 [6] | 0.0 [0] | 0.2 [1] | 0.0 [0] |
| b2000 | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.7 [4] | 0.0 [0] | 1.1 [6] | 0.2 [1] | 0.0 [0] | 5.6 [8] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 1.8 [2] | 1.4 [8] | 0.0 [0] | 0.0 [0] | 0.2 [1] | 0.2 [1] | 1.6 [5] | 0.5 [3] | 0.4 [2] | 0.5 [2] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.4 [2] | 0.0 [0] | 8.1 [10] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.7 [1] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.2 [1] | 0.0 [0] | 5.8 [10] | 7.0 [10] | 0.0 [0] | 0.4 [2] | 0.0 [0] |
| b2200 | 0.0 [0] | 1.2 [5] | 0.0 [0] | 0.0 [0] | 0.6 [4] | 0.0 [0] | 0.6 [4] | 0.1 [1] | 0.3 [2] | 1.0 [2] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 2.8 [3] | 0.1 [1] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.4 [3] | 0.0 [0] | 0.0 [0] | 0.1 [1] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.4 [1] | 0.0 [0] | 0.3 [1] | 0.0 [0] | 5.2 [8] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.6 [3] | 0.1 [1] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.3 [2] | 0.1 [1] | 2.6 [8] | 2.3 [5] | 0.3 [1] | 0.0 [0] | 0.0 [0] |
| b2400 | 0.0 [0] | 0.3 [2] | 0.0 [0] | 0.0 [0] | 0.6 [4] | 0.0 [0] | 0.9 [6] | 0.0 [0] | 0.3 [2] | 5.1 [6] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 1.2 [3] | 0.7 [5] | 0.0 [0] | 0.0 [0] | 0.1 [1] | 0.0 [0] | 0.7 [5] | 0.1 [1] | 0.0 [0] | 0.1 [1] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.4 [2] | 0.0 [0] | 8.4 [8] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.1 [1] | 0.3 [2] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.3 [1] | 0.6 [4] | 0.0 [0] | 4.6 [9] | 6.5 [9] | 0.0 [0] | 0.4 [2] | 0.0 [0] |
| b2600 | 0.0 [0] | 1.0 [6] | 0.0 [0] | 0.0 [0] | 0.5 [3] | 0.0 [0] | 0.5 [3] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.2 [1] | 0.3 [2] | 0.0 [0] | 3.1 [3] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.3 [2] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.2 [1] | 0.3 [1] | 0.0 [0] | 8.2 [10] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 1.2 [3] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 5.2 [8] | 3.8 [8] | 0.0 [0] | 0.5 [3] | 0.0 [0] |
| b2800 | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.3 [2] | 0.0 [0] | 0.7 [4] | 0.0 [0] | 0.0 [0] | 7.4 [8] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 2.6 [2] | 1.2 [7] | 0.0 [0] | 0.0 [0] | 0.2 [1] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.2 [1] | 0.0 [0] | 1.9 [3] | 0.0 [0] | 10.2 [10] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.2 [1] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 1.4 [4] | 0.2 [1] | 5.7 [10] | 7.3 [8] | 0.3 [1] | 0.3 [2] | 0.0 [0] |

Every game with its moves and per-move labels is in `games.jsonl` (kept gzipped outside the repo from now on).
