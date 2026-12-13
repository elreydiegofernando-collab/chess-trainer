# Calibration results: t05s3-round1

Status: finished. Games played: 520. Round: 1. Started 2026-12-13T01:01:26.298Z.
Seed `t05`, ply cap 300, label depth 12, bots.json sha256 `2e174551fbe5` (the roster used is saved here as bots.json). Positions played: 20 of the 20 start positions, both colors.
Engines open at most at once: 2 (limit 2). Bot searches cut short by the safety cap: 0 (must be 0).
Average loss is per bot move in centipawns at depth 12. "Clamped" counts each move at most 1000 (this is the figure T05 compares); "unclamped" counts a mate-sized blunder at its full size.
Hang mark: the coach's own `hang` tag on the bot's move. "Line-based" is the earlier reading (the opponent's best line starts with a capture netting 3 or more, and the bot's evaluation fell 200 or more). Threat, trade and exchange are other coach tags; they do not count toward the mark.

## Marks (T05)

- MET: 300 v 100 scores 60.0% over 40 games (needs 60% or more) (score300)
- MET: 400 v 200 scores 71.3% over 40 games (needs 60% or more) (score400)
- NOT MET: 500 v 300 scores 58.8% over 40 games (needs 60% or more) (score500)
- NOT MET: 600 v 400 scores 46.3% over 40 games (needs 60% or more) (score600)
- MET: 700 v 500 scores 68.8% over 40 games (needs 60% or more) (score700)
- MET: 800 v 600 scores 67.5% over 40 games (needs 60% or more) (score800)
- MET: 900 v 700 scores 87.5% over 40 games (needs 60% or more) (score900)
- MET: 1000 v 800 scores 70.0% over 40 games (needs 60% or more) (score1000)
- MET: 1100 v 900 scores 68.8% over 40 games (needs 60% or more) (score1100)
- MET: 1200 v 1000 scores 82.5% over 40 games (needs 60% or more) (score1200)
- MET: 1300 v 1100 scores 73.8% over 40 games (needs 60% or more) (score1300)
- NOT MET: average loss per move, clamped (unclamped): 100 251 (10273), 200 247 (9455), 300 194 (7091), 400 165 (3936), 500 138 (2579), 600 141 (2759), 700 133 (2761), 800 119 (2189), 900 105 (2216), 1000 104 (2141), 1100 94 (1993), 1200 86 (1736), 1300 83 (2235). Does not drop at: 500 to 600 (lossDrops)
- MET: the 1300 bot scores 31.3% against the 1400 bot over 40 games (needs 20% to 50%) (join)
- MET: the 400 bot hangs a piece (coach tag hang) in 36 of 40 games (needs 34 or more) (hang400)
- MET: the 500 bot hangs a piece (coach tag hang) in 38 of 40 games (needs 34 or more) (hang500)
- MET: the 600 bot hangs a piece (coach tag hang) in 40 of 40 games (needs 34 or more) (hang600)
- MET: the 700 bot hangs a piece (coach tag hang) in 37 of 40 games (needs 34 or more) (hang700)
- MET: the 800 bot hangs a piece (coach tag hang) in 34 of 40 games, fewer than the lowest of 400 to 700 (36) (fewerHang800)
- MET: the 900 bot hangs a piece (coach tag hang) in 30 of 40 games, fewer than the lowest of 400 to 700 (36) (fewerHang900)
- MET: the 1000 bot hangs a piece (coach tag hang) in 35 of 40 games, fewer than the lowest of 400 to 700 (36) (fewerHang1000)
- MET: the 1100 bot hangs a piece (coach tag hang) in 28 of 40 games, fewer than the lowest of 400 to 700 (36) (fewerHang1100)
- MET: the 800 to 1100 bots together miss a fork or skewer (coach tags missedFork, missedSkewer) on 12 of 36 chances (33.3%; a chance is a move tagged missedFork, missedSkewer, win-fork or win-skewer; needs 30% or more) (forkSkewer)
- MET: the 100 bot misses a mate in 1 in 12 of 12 chances (100.0%, needs 50% or more) (mate100)
- MET: the 200 bot misses a mate in 1 in 206 of 210 chances (98.1%, needs 50% or more) (mate200)
- MET: the 300 bot misses a mate in 1 in 134 of 144 chances (93.1%, needs 50% or more) (mate300)
- Overall: not met
- Reported, not counted: pin or discovered, the 1200 bot walks into one (coach tags pin, discovered) in 2 of 40 games (5.0%; the old goal was 25% or more; report only, not a mark)
- Reported, not counted: pin or discovered, the 1300 bot walks into one (coach tags pin, discovered) in 8 of 80 games (10.0%; the old goal was 25% or more; report only, not a mark)
- Reported, not counted: spot check 1600 v 1400: not played
- Reported, not counted: spot check 2000 v 1800: not played
- Reported, not counted: spot check 2400 v 2200: not played
- Reported, not counted: spot check 2800 v 2600: not played
- Reported, not counted: held-out positions: not played
- Reported, not counted: hang games, mean per bot: 400 to 700 37.8, 800 to 1100 31.8 (of 40)
- Reported, not counted: fork or skewer, the 800 bot: missed 5 of 13 chances, and missed one in 5 of 80 games
- Reported, not counted: fork or skewer, the 900 bot: missed 3 of 6 chances, and missed one in 3 of 80 games
- Reported, not counted: fork or skewer, the 1000 bot: missed 2 of 7 chances, and missed one in 2 of 80 games
- Reported, not counted: fork or skewer, the 1100 bot: missed 2 of 10 chances, and missed one in 2 of 80 games

## Pairs

| Pair | Games | Score (strong bot) | W | D | Cap draws | L | Avg plies | Strong avg loss (clamped / unclamped) | Weak avg loss (clamped / unclamped) | Strong hang games (coach tag) | Weak hang games (coach tag) | Strong line-based | Strong threat | Strong trade | Strong exchange |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| b0600 v b0400 | 40 | 46.3% | 9 | 19 | 0 | 12 | 116 | 141 / 2717 | 142 / 3053 | 40 | 40 | 40 | 30 | 13 | 5 |
| b0700 v b0500 | 40 | 68.8% | 19 | 17 | 0 | 4 | 127 | 126 / 2070 | 129 / 2038 | 37 | 39 | 40 | 29 | 13 | 3 |
| b0800 v b0600 | 40 | 67.5% | 23 | 8 | 0 | 9 | 101 | 131 / 2404 | 140 / 2808 | 34 | 38 | 38 | 23 | 11 | 4 |
| b0900 v b0700 | 40 | 87.5% | 31 | 8 | 0 | 1 | 87 | 112 / 2472 | 144 / 3774 | 30 | 38 | 34 | 13 | 13 | 3 |
| b0500 v b0300 | 40 | 58.8% | 9 | 28 | 1 | 2 | 167 | 145 / 2986 | 158 / 3831 | 38 | 26 | 39 | 30 | 19 | 4 |
| b0400 v b0200 | 40 | 71.3% | 17 | 22 | 1 | 0 | 140 | 184 / 4670 | 197 / 5034 | 36 | 35 | 40 | 34 | 21 | 4 |
| b1000 v b0800 | 40 | 70.0% | 25 | 6 | 0 | 9 | 107 | 99 / 1788 | 108 / 1985 | 35 | 39 | 40 | 17 | 6 | 3 |
| b1100 v b0900 | 40 | 68.8% | 24 | 7 | 0 | 9 | 101 | 91 / 2028 | 99 / 1995 | 28 | 38 | 34 | 9 | 7 | 3 |
| b1200 v b1000 | 40 | 82.5% | 33 | 0 | 0 | 7 | 71 | 86 / 1736 | 112 / 2676 | 20 | 32 | 37 | 18 | 11 | 5 |
| b1300 v b1100 | 40 | 73.8% | 28 | 3 | 0 | 9 | 88 | 83 / 1482 | 98 / 1952 | 30 | 32 | 33 | 17 | 9 | 2 |
| b1400 v b1300 | 40 | 68.8% | 20 | 9 | 6 | 5 | 136 | 73 / 2306 | 84 / 2722 | 6 | 32 | 16 | 11 | 6 | 0 |
| b0300 v b0100 | 40 | 60.0% | 8 | 18 | 14 | 0 | 197 | 224 / 9852 | 223 / 8931 | 34 | 28 | 40 | 37 | 30 | 4 |
| b0200 v b0100 | 40 | 55.0% | 4 | 23 | 13 | 0 | 222 | 278 / 12239 | 276 / 11464 | 34 | 38 | 40 | 37 | 32 | 9 |

Cap draws are games that hit the ply cap; they score half a point and are shown apart from real draws.

## Bots (over the games from the start positions; held-out games are not counted)

| Bot | Games | Moves | Avg loss clamped | Avg loss unclamped | Hang games (coach tag) | Line-based | Threat games | Trade games | Exchange games | Missed fork or skewer games | Fork or skewer chances (reported only) | Fork or skewer missed (reported only) | Pin or discovered games | Mate-in-1 chances | Missed | Miss rate |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| b0100 | 80 | 8366 | 251 | 10273 | 66 | 80 | 68 | 26 | 15 | 13 | 22 | 17 | 5 | 12 | 12 | 100.0% |
| b0200 | 80 | 7240 | 247 | 9455 | 69 | 80 | 71 | 53 | 12 | 18 | 27 | 26 | 7 | 210 | 206 | 98.1% |
| b0300 | 80 | 7283 | 194 | 7091 | 60 | 78 | 73 | 56 | 11 | 13 | 18 | 16 | 5 | 144 | 134 | 93.1% |
| b0400 | 80 | 5130 | 165 | 3936 | 76 | 79 | 54 | 30 | 8 | 10 | 19 | 12 | 1 | 62 | 33 | 53.2% |
| b0500 | 80 | 5881 | 138 | 2579 | 77 | 79 | 59 | 37 | 7 | 5 | 8 | 5 | 4 | 24 | 11 | 45.8% |
| b0600 | 80 | 4353 | 141 | 2759 | 78 | 80 | 63 | 26 | 9 | 3 | 5 | 3 | 1 | 36 | 18 | 50.0% |
| b0700 | 80 | 4261 | 133 | 2761 | 75 | 79 | 53 | 25 | 10 | 4 | 9 | 5 | 1 | 32 | 12 | 37.5% |
| b0800 | 80 | 4172 | 119 | 2189 | 73 | 78 | 41 | 22 | 6 | 5 | 13 | 5 | 0 | 48 | 16 | 33.3% |
| b0900 | 80 | 3764 | 105 | 2216 | 68 | 72 | 30 | 25 | 6 | 3 | 6 | 3 | 1 | 58 | 18 | 31.0% |
| b1000 | 80 | 3566 | 104 | 2141 | 67 | 78 | 35 | 14 | 4 | 2 | 7 | 2 | 1 | 44 | 12 | 27.3% |
| b1100 | 80 | 3774 | 94 | 1993 | 60 | 70 | 25 | 16 | 6 | 2 | 10 | 2 | 3 | 42 | 9 | 21.4% |
| b1200 | 40 | 1429 | 86 | 1736 | 20 | 37 | 18 | 11 | 5 | 2 | 2 | 2 | 2 | 38 | 5 | 13.2% |
| b1300 | 80 | 4473 | 83 | 2235 | 62 | 71 | 37 | 19 | 5 | 4 | 17 | 4 | 8 | 36 | 3 | 8.3% |
| b1400 | 40 | 2724 | 73 | 2306 | 6 | 16 | 11 | 6 | 0 | 3 | 10 | 3 | 0 | 25 | 5 | 20.0% |

## Label rates (the coach's tags on bot moves, good and bad: moves per 100 bot moves, then [games with at least one])

| Bot | activeKing | allowMate | backRank | castleLost | castles | centerPawn | develops | discovered | exchange | forcesMate | fork | hang | kingCenter | kingUp | mateDone | mateThreat | missedDiscovered | missedExchange | missedFork | missedFree | missedMate | missedPin | missedRemove | missedSkewer | opposition | oppositionWin | passer | passerAllowed | pin | pushPasser | removeDefender | saves | shield | skewer | stalemate | stopsMate | threat | trade | twice | undeveloped | win-discovered | win-exchange | win-fork | win-free | win-material | win-pin | win-removeDefender | win-skewer |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| b0100 | 0.0 [0] | 9.1 [77] | 0.2 [5] | 0.1 [7] | 0.0 [2] | 0.0 [2] | 0.1 [6] | 0.0 [3] | 0.3 [15] | 0.1 [3] | 0.3 [17] | 2.5 [66] | 0.0 [1] | 4.4 [30] | 0.0 [0] | 0.5 [21] | 0.0 [1] | 0.2 [12] | 0.2 [11] | 7.5 [79] | 0.5 [10] | 0.0 [0] | 0.3 [18] | 0.0 [3] | 0.1 [3] | 0.0 [3] | 0.3 [7] | 3.1 [59] | 0.0 [2] | 0.2 [10] | 0.4 [24] | 1.1 [49] | 0.0 [0] | 0.0 [3] | 0.0 [0] | 0.7 [31] | 3.3 [68] | 0.4 [26] | 0.0 [1] | 0.0 [1] | 0.0 [2] | 0.1 [7] | 0.1 [5] | 2.4 [60] | 4.2 [68] | 0.0 [1] | 0.1 [7] | 0.0 [0] |
| b0200 | 0.0 [2] | 1.5 [33] | 0.1 [3] | 0.1 [5] | 0.0 [1] | 0.0 [1] | 0.1 [8] | 0.1 [4] | 0.2 [12] | 11.1 [45] | 0.2 [12] | 2.6 [69] | 0.0 [1] | 3.3 [39] | 0.1 [4] | 0.3 [13] | 0.0 [3] | 0.3 [16] | 0.3 [17] | 7.9 [76] | 5.4 [48] | 0.0 [2] | 0.4 [19] | 0.0 [2] | 0.1 [3] | 0.3 [16] | 2.1 [37] | 0.8 [26] | 0.0 [3] | 1.9 [41] | 0.3 [15] | 2.5 [62] | 0.0 [0] | 0.0 [3] | 0.2 [17] | 0.2 [8] | 4.6 [71] | 1.0 [53] | 0.0 [1] | 0.0 [2] | 0.0 [1] | 0.1 [8] | 0.0 [1] | 2.5 [63] | 3.3 [54] | 0.1 [3] | 0.1 [5] | 0.0 [0] |
| b0300 | 0.1 [2] | 0.3 [15] | 0.0 [1] | 0.1 [6] | 0.0 [0] | 0.0 [2] | 0.1 [8] | 0.0 [2] | 0.2 [11] | 12.0 [55] | 0.1 [7] | 1.8 [60] | 0.0 [1] | 3.5 [40] | 0.1 [10] | 0.1 [7] | 0.0 [1] | 0.1 [6] | 0.2 [11] | 4.0 [75] | 4.1 [59] | 0.0 [2] | 0.4 [20] | 0.0 [2] | 0.0 [1] | 0.2 [9] | 4.1 [56] | 0.2 [9] | 0.1 [3] | 4.1 [53] | 0.2 [9] | 2.2 [59] | 0.0 [1] | 0.0 [2] | 0.2 [14] | 0.0 [0] | 3.4 [73] | 1.6 [56] | 0.0 [1] | 0.0 [0] | 0.0 [1] | 0.1 [4] | 0.0 [2] | 2.3 [57] | 6.4 [56] | 0.0 [0] | 0.0 [1] | 0.0 [0] |
| b0400 | 0.0 [0] | 1.1 [19] | 0.1 [5] | 0.0 [0] | 0.1 [6] | 0.0 [2] | 0.3 [16] | 0.0 [0] | 0.2 [8] | 2.5 [38] | 0.1 [7] | 6.3 [76] | 0.0 [1] | 5.9 [46] | 0.6 [29] | 0.1 [4] | 0.0 [2] | 0.1 [4] | 0.2 [10] | 4.3 [72] | 1.9 [41] | 0.0 [2] | 0.1 [5] | 0.0 [0] | 0.0 [0] | 0.8 [22] | 0.8 [24] | 1.0 [29] | 0.0 [1] | 6.2 [47] | 0.3 [12] | 4.3 [72] | 0.0 [1] | 0.0 [0] | 0.0 [0] | 0.1 [5] | 2.8 [54] | 0.7 [30] | 0.0 [0] | 0.0 [1] | 0.1 [4] | 0.3 [15] | 0.1 [4] | 7.4 [77] | 9.6 [67] | 0.0 [1] | 0.3 [14] | 0.1 [3] |
| b0500 | 0.0 [0] | 1.8 [36] | 0.0 [2] | 0.0 [2] | 0.0 [2] | 0.0 [2] | 0.3 [15] | 0.0 [1] | 0.1 [7] | 0.6 [9] | 0.2 [11] | 5.1 [77] | 0.0 [1] | 10.5 [57] | 0.2 [12] | 0.1 [5] | 0.0 [0] | 0.1 [5] | 0.1 [5] | 3.2 [68] | 0.4 [18] | 0.0 [1] | 0.1 [4] | 0.0 [0] | 0.0 [2] | 1.1 [27] | 0.1 [5] | 1.9 [44] | 0.1 [3] | 2.6 [40] | 0.3 [13] | 2.4 [59] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.1 [3] | 2.4 [59] | 0.7 [37] | 0.0 [1] | 0.0 [0] | 0.0 [0] | 0.3 [14] | 0.1 [3] | 7.0 [75] | 6.7 [68] | 0.1 [3] | 0.2 [10] | 0.0 [0] |
| b0600 | 0.0 [2] | 1.5 [39] | 0.1 [2] | 0.0 [1] | 0.1 [6] | 0.1 [4] | 0.4 [19] | 0.0 [0] | 0.2 [9] | 1.6 [21] | 0.1 [6] | 6.2 [78] | 0.0 [0] | 6.3 [40] | 0.4 [18] | 0.1 [5] | 0.0 [1] | 0.0 [2] | 0.1 [3] | 2.9 [63] | 0.8 [19] | 0.0 [1] | 0.2 [9] | 0.0 [0] | 0.0 [1] | 0.9 [21] | 0.5 [11] | 1.2 [33] | 0.0 [1] | 4.9 [39] | 0.2 [7] | 3.4 [62] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.1 [6] | 2.8 [63] | 0.7 [26] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.3 [11] | 0.0 [2] | 7.5 [71] | 8.3 [64] | 0.0 [2] | 0.2 [10] | 0.0 [0] |
| b0700 | 0.0 [0] | 1.2 [31] | 0.1 [6] | 0.1 [4] | 0.1 [5] | 0.0 [1] | 0.5 [19] | 0.0 [0] | 0.2 [10] | 1.7 [23] | 0.1 [6] | 5.5 [75] | 0.0 [0] | 5.6 [32] | 0.4 [19] | 0.1 [6] | 0.0 [0] | 0.1 [3] | 0.1 [4] | 4.1 [67] | 0.8 [16] | 0.0 [1] | 0.2 [7] | 0.0 [0] | 0.0 [2] | 0.7 [15] | 1.0 [20] | 0.6 [15] | 0.0 [1] | 5.6 [36] | 0.2 [6] | 4.0 [67] | 0.0 [1] | 0.0 [0] | 0.0 [0] | 0.2 [9] | 2.3 [53] | 0.7 [25] | 0.0 [0] | 0.0 [0] | 0.0 [2] | 0.2 [7] | 0.1 [4] | 6.6 [67] | 9.3 [64] | 0.0 [0] | 0.3 [11] | 0.0 [0] |
| b0800 | 0.0 [2] | 1.1 [32] | 0.0 [2] | 0.0 [0] | 0.2 [9] | 0.0 [2] | 0.6 [25] | 0.0 [0] | 0.1 [6] | 2.5 [30] | 0.1 [4] | 4.6 [73] | 0.0 [0] | 4.4 [33] | 0.8 [32] | 0.1 [5] | 0.0 [1] | 0.1 [4] | 0.1 [5] | 4.5 [74] | 0.6 [18] | 0.1 [5] | 0.3 [10] | 0.0 [0] | 0.0 [0] | 0.7 [14] | 0.8 [22] | 0.6 [19] | 0.0 [0] | 3.7 [37] | 0.2 [8] | 5.2 [75] | 0.0 [0] | 0.0 [1] | 0.0 [0] | 0.3 [8] | 1.7 [41] | 0.6 [22] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.3 [10] | 0.2 [8] | 7.1 [76] | 7.6 [67] | 0.0 [2] | 0.5 [18] | 0.0 [0] |
| b0900 | 0.0 [0] | 0.9 [22] | 0.0 [1] | 0.0 [1] | 0.2 [6] | 0.1 [2] | 0.5 [17] | 0.0 [0] | 0.2 [6] | 3.3 [33] | 0.1 [4] | 4.2 [68] | 0.0 [0] | 4.8 [28] | 1.0 [39] | 0.1 [2] | 0.0 [0] | 0.0 [1] | 0.1 [3] | 2.9 [54] | 0.8 [20] | 0.0 [0] | 0.1 [2] | 0.0 [0] | 0.0 [0] | 0.4 [10] | 0.3 [8] | 0.7 [20] | 0.0 [1] | 3.5 [25] | 0.1 [4] | 5.7 [70] | 0.0 [1] | 0.0 [0] | 0.0 [0] | 0.4 [10] | 1.5 [30] | 0.7 [25] | 0.0 [0] | 0.0 [1] | 0.0 [1] | 0.4 [13] | 0.1 [3] | 7.0 [70] | 8.9 [60] | 0.1 [3] | 0.1 [4] | 0.0 [0] |
| b1000 | 0.0 [0] | 1.1 [30] | 0.1 [4] | 0.0 [1] | 0.4 [14] | 0.0 [1] | 1.0 [32] | 0.0 [1] | 0.1 [4] | 2.3 [30] | 0.3 [9] | 4.7 [67] | 0.1 [2] | 2.3 [23] | 0.9 [32] | 0.1 [2] | 0.0 [0] | 0.0 [0] | 0.1 [2] | 2.9 [46] | 0.6 [17] | 0.0 [1] | 0.2 [6] | 0.0 [0] | 0.0 [1] | 0.2 [5] | 0.3 [6] | 0.7 [19] | 0.1 [1] | 3.4 [26] | 0.4 [10] | 7.2 [72] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.4 [10] | 1.2 [35] | 0.4 [14] | 0.0 [0] | 0.0 [0] | 0.1 [2] | 0.3 [11] | 0.1 [5] | 6.0 [71] | 7.8 [62] | 0.1 [4] | 0.2 [8] | 0.0 [0] |
| b1100 | 0.0 [0] | 1.1 [28] | 0.1 [3] | 0.0 [1] | 0.3 [12] | 0.1 [2] | 0.7 [25] | 0.0 [0] | 0.2 [6] | 2.6 [34] | 0.2 [5] | 4.0 [60] | 0.0 [0] | 4.6 [26] | 0.9 [33] | 0.1 [2] | 0.0 [1] | 0.1 [5] | 0.1 [2] | 2.0 [48] | 0.4 [11] | 0.1 [2] | 0.1 [3] | 0.0 [0] | 0.0 [0] | 0.4 [6] | 0.3 [8] | 0.4 [11] | 0.1 [3] | 2.5 [26] | 0.2 [7] | 6.2 [74] | 0.0 [1] | 0.0 [0] | 0.0 [0] | 0.5 [13] | 1.0 [25] | 0.4 [16] | 0.0 [0] | 0.0 [0] | 0.0 [1] | 0.3 [12] | 0.2 [8] | 7.2 [77] | 7.7 [64] | 0.1 [4] | 0.2 [7] | 0.0 [0] |
| b1200 | 0.0 [0] | 0.4 [5] | 0.0 [0] | 0.0 [0] | 0.3 [5] | 0.1 [1] | 0.9 [12] | 0.1 [1] | 0.3 [5] | 7.0 [29] | 0.4 [6] | 2.1 [20] | 0.0 [0] | 0.3 [3] | 2.3 [33] | 0.1 [1] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 2.3 [22] | 0.8 [10] | 0.0 [0] | 0.2 [2] | 0.1 [2] | 0.0 [0] | 0.0 [0] | 0.5 [6] | 0.1 [2] | 0.1 [1] | 1.2 [10] | 0.1 [2] | 8.0 [36] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.3 [3] | 1.4 [18] | 0.8 [11] | 0.0 [0] | 0.0 [0] | 0.2 [3] | 0.3 [5] | 0.0 [0] | 8.6 [35] | 7.4 [31] | 0.2 [2] | 0.1 [2] | 0.0 [0] |
| b1300 | 0.0 [0] | 1.7 [33] | 0.1 [4] | 0.0 [2] | 0.4 [17] | 0.0 [0] | 0.8 [30] | 0.0 [2] | 0.1 [5] | 2.0 [32] | 0.2 [7] | 2.9 [62] | 0.0 [2] | 4.0 [19] | 0.7 [33] | 0.1 [5] | 0.0 [0] | 0.1 [3] | 0.1 [4] | 1.3 [38] | 0.1 [5] | 0.0 [2] | 0.1 [3] | 0.0 [0] | 0.0 [1] | 0.0 [0] | 0.1 [2] | 0.3 [11] | 0.2 [6] | 1.3 [24] | 0.2 [6] | 5.9 [74] | 0.0 [2] | 0.0 [0] | 0.0 [0] | 0.3 [9] | 1.1 [37] | 0.4 [19] | 0.0 [1] | 0.0 [0] | 0.0 [1] | 0.3 [14] | 0.3 [7] | 5.2 [67] | 6.0 [63] | 0.1 [4] | 0.2 [8] | 0.0 [1] |
| b1400 | 0.0 [0] | 0.1 [4] | 0.0 [1] | 0.0 [1] | 0.3 [8] | 0.0 [1] | 1.0 [25] | 0.0 [0] | 0.0 [0] | 4.1 [25] | 0.2 [5] | 0.3 [6] | 0.1 [2] | 1.4 [10] | 0.7 [19] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.1 [3] | 2.5 [31] | 0.7 [12] | 0.1 [2] | 0.1 [2] | 0.0 [0] | 0.0 [0] | 0.0 [1] | 0.5 [9] | 0.1 [3] | 0.0 [0] | 1.9 [12] | 0.1 [3] | 5.7 [33] | 0.0 [0] | 0.0 [1] | 0.0 [0] | 0.0 [1] | 0.6 [11] | 0.2 [6] | 0.0 [0] | 0.0 [0] | 0.1 [3] | 0.4 [8] | 0.2 [4] | 5.3 [39] | 6.8 [30] | 0.1 [4] | 0.1 [2] | 0.1 [2] |

Every game with its moves and per-move labels is in `games.jsonl` (kept gzipped outside the repo from now on).
