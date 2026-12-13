# Calibration results: t05-confirm-400v200

Status: finished. Games played: 120. Round: 1. Started 2026-12-13T20:01:27.587Z.
Seed `t05-confirm`, ply cap 300, label depth 12, bots.json sha256 `7d24a52d45e2` (the roster used is saved here as bots.json). Positions played: 20 of the 20 start positions, both colors.
Engines open at most at once: 2 (limit 2). Bot searches cut short by the safety cap: 0 (must be 0).
Average loss is per bot move in centipawns at depth 12. "Clamped" counts each move at most 1000 (this is the figure in the T05 loss ladder, report only); "unclamped" counts a mate-sized blunder at its full size.
Hang mark: the coach's own `hang` tag on the bot's move. "Line-based" is the earlier reading (the opponent's best line starts with a capture netting 3 or more, and the bot's evaluation fell 200 or more). Threat, trade and exchange are other coach tags; they do not count toward the mark.

## Marks (T04)

- MET: 400 v 200 scores 63.7% over 40 games (needs 60% or more) (score)
- MET: the 400 bot hangs a piece (coach tag hang) in 37 of 40 games (needs 34 or more). Reported, not counted: old line-based count 40, threat 36, trade 18, exchange 5 (hangs)
- MET: the 100 bot misses a mate in 1 in 20 of 20 chances (100.0%, needs 50% or more) (mate100)
- MET: the 200 bot misses a mate in 1 in 149 of 163 chances (91.4%, needs 50% or more) (mate200)
- MET: the 300 bot misses a mate in 1 in 27 of 29 chances (93.1%, needs 50% or more) (mate300)
- Overall: met

## Pairs

| Pair | Games | Score (strong bot) | W | D | Cap draws | L | Avg plies | Strong avg loss (clamped / unclamped) | Weak avg loss (clamped / unclamped) | Strong hang games (coach tag) | Weak hang games (coach tag) | Strong line-based | Strong threat | Strong trade | Strong exchange |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| b0400 v b0200 | 40 | 63.7% | 14 | 22 | 1 | 3 | 140 | 187 / 3804 | 197 / 3872 | 37 | 35 | 40 | 36 | 18 | 5 |
| b0200 v b0100 | 40 | 63.7% | 11 | 16 | 13 | 0 | 225 | 266 / 10568 | 268 / 10170 | 34 | 36 | 40 | 39 | 30 | 9 |
| b0300 v b0200 | 40 | 52.5% | 2 | 36 | 2 | 0 | 206 | 190 / 5207 | 188 / 5064 | 37 | 38 | 40 | 34 | 33 | 5 |

Cap draws are games that hit the ply cap; they score half a point and are shown apart from real draws.

## Bots (over the games from the start positions; held-out games are not counted)

| Bot | Games | Moves | Avg loss clamped | Avg loss unclamped | Hang games (coach tag) | Line-based | Threat games | Trade games | Exchange games | Missed fork or skewer games | Fork or skewer chances (reported only) | Fork or skewer missed (reported only) | Pin or discovered games | Mate-in-1 chances | Missed | Miss rate |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| b0100 | 40 | 4498 | 268 | 10170 | 36 | 40 | 38 | 18 | 8 | 10 | 21 | 16 | 5 | 20 | 20 | 100.0% |
| b0200 | 120 | 11439 | 221 | 6939 | 107 | 120 | 112 | 75 | 22 | 27 | 39 | 37 | 13 | 163 | 149 | 91.4% |
| b0300 | 40 | 4126 | 190 | 5207 | 37 | 40 | 34 | 33 | 5 | 10 | 13 | 11 | 4 | 29 | 27 | 93.1% |
| b0400 | 40 | 2807 | 187 | 3804 | 37 | 40 | 36 | 18 | 5 | 5 | 17 | 8 | 3 | 27 | 13 | 48.1% |

## Label rates (the coach's tags on bot moves, good and bad: moves per 100 bot moves, then [games with at least one])

| Bot | activeKing | allowMate | backRank | castleLost | castles | centerPawn | develops | discovered | exchange | forcesMate | fork | hang | kingCenter | kingUp | mateDone | mateThreat | missedDiscovered | missedExchange | missedFork | missedFree | missedMate | missedPin | missedRemove | missedSkewer | opposition | oppositionWin | passer | passerAllowed | pin | pushPasser | removeDefender | saves | shield | skewer | stalemate | stopsMate | threat | trade | twice | win-discovered | win-exchange | win-fork | win-free | win-material | win-pin | win-removeDefender |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| b0100 | 0.0 [1] | 8.0 [38] | 0.2 [3] | 0.0 [0] | 0.0 [1] | 0.0 [0] | 0.1 [4] | 0.1 [4] | 0.2 [8] | 0.5 [2] | 0.3 [10] | 3.0 [36] | 0.0 [1] | 5.6 [24] | 0.0 [0] | 0.3 [7] | 0.0 [2] | 0.3 [9] | 0.3 [10] | 7.6 [39] | 1.2 [12] | 0.1 [3] | 0.5 [13] | 0.0 [1] | 0.0 [0] | 0.2 [6] | 0.2 [5] | 4.1 [36] | 0.0 [1] | 0.6 [12] | 0.4 [15] | 1.5 [29] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.5 [14] | 3.7 [38] | 0.4 [18] | 0.0 [0] | 0.0 [2] | 0.1 [5] | 0.1 [5] | 2.9 [34] | 4.6 [36] | 0.0 [1] | 0.1 [5] |
| b0200 | 0.0 [5] | 2.4 [63] | 0.0 [1] | 0.0 [5] | 0.0 [3] | 0.0 [2] | 0.1 [11] | 0.0 [5] | 0.2 [22] | 4.9 [43] | 0.3 [21] | 2.6 [107] | 0.0 [0] | 5.8 [78] | 0.1 [14] | 0.2 [14] | 0.0 [3] | 0.2 [17] | 0.3 [25] | 7.0 [116] | 3.1 [63] | 0.1 [4] | 0.3 [25] | 0.0 [3] | 0.1 [4] | 0.3 [20] | 2.1 [50] | 1.4 [53] | 0.1 [8] | 1.6 [52] | 0.3 [23] | 1.9 [89] | 0.0 [2] | 0.0 [2] | 0.1 [7] | 0.1 [15] | 4.2 [112] | 1.1 [75] | 0.0 [2] | 0.0 [0] | 0.1 [9] | 0.0 [2] | 3.2 [104] | 4.8 [93] | 0.0 [0] | 0.1 [10] |
| b0300 | 0.1 [2] | 0.5 [12] | 0.0 [1] | 0.0 [1] | 0.0 [0] | 0.0 [0] | 0.1 [4] | 0.1 [2] | 0.2 [5] | 5.1 [23] | 0.4 [12] | 2.6 [37] | 0.0 [0] | 3.7 [30] | 0.0 [2] | 0.1 [4] | 0.0 [2] | 0.2 [9] | 0.2 [9] | 4.5 [39] | 2.9 [31] | 0.2 [5] | 0.2 [7] | 0.0 [2] | 0.1 [2] | 0.1 [3] | 3.1 [30] | 0.5 [8] | 0.1 [2] | 3.8 [31] | 0.1 [4] | 2.7 [35] | 0.0 [1] | 0.0 [1] | 0.1 [4] | 0.0 [0] | 3.2 [34] | 1.4 [33] | 0.0 [0] | 0.0 [0] | 0.2 [8] | 0.0 [2] | 2.5 [32] | 7.0 [32] | 0.0 [0] | 0.0 [2] |
| b0400 | 0.0 [0] | 1.4 [14] | 0.3 [5] | 0.0 [0] | 0.1 [2] | 0.0 [1] | 0.1 [2] | 0.1 [2] | 0.3 [5] | 1.2 [17] | 0.4 [10] | 7.4 [37] | 0.0 [0] | 6.3 [22] | 0.5 [14] | 0.1 [2] | 0.0 [1] | 0.1 [1] | 0.3 [5] | 4.0 [36] | 1.5 [18] | 0.0 [1] | 0.1 [4] | 0.0 [0] | 0.0 [1] | 0.9 [13] | 0.6 [10] | 1.4 [16] | 0.0 [1] | 5.3 [21] | 0.2 [4] | 3.5 [33] | 0.0 [0] | 0.1 [1] | 0.0 [0] | 0.1 [4] | 4.9 [36] | 0.9 [18] | 0.0 [0] | 0.0 [0] | 0.2 [5] | 0.3 [9] | 7.6 [40] | 9.4 [33] | 0.1 [3] | 0.1 [3] |

Every game with its moves and per-move labels is in `games.jsonl` (kept gzipped outside the repo from now on).
