# Calibration results: t04-round1

Status: finished. Games played: 120. Round: 1. Started 2026-12-11T21:31:05.480Z.
Seed `t04`, ply cap 300, label depth 12, bots.json sha256 `ecffefed2a80`. Positions: the 20 start positions, both colors.
Engines open at most at once: 2 (limit 2). Bot searches cut short by the safety cap: 0 (must be 0).
Average loss is per bot move in centipawns at depth 12, each move counted at most 1000.

## Marks (T04)

- NOT MET: 400 v 200 scores 56.3% over 40 games (needs 60% or more) (score)
- MET: the 400 bot hangs a piece in 40 of 40 games (needs 34 or more) (hangs)
- MET: the 100 bot misses a mate in 1 in 19 of 19 chances (100.0%, needs 50% or more) (mate100)
- MET: the 200 bot misses a mate in 1 in 81 of 87 chances (93.1%, needs 50% or more) (mate200)
- MET: the 300 bot misses a mate in 1 in 33 of 35 chances (94.3%, needs 50% or more) (mate300)
- Overall: not met

## Pairs

| Pair | Games | Score (strong bot) | W | D | Cap draws | L | Avg plies | Strong avg loss | Weak avg loss | Strong hang games | Weak hang games |
|---|---|---|---|---|---|---|---|---|---|---|---|
| b0400 v b0200 | 40 | 56.3% | 7 | 27 | 4 | 2 | 169 | 220 | 229 | 40 | 40 |
| b0200 v b0100 | 40 | 55.0% | 4 | 34 | 2 | 0 | 211 | 241 | 239 | 40 | 40 |
| b0300 v b0200 | 40 | 52.5% | 2 | 36 | 2 | 0 | 196 | 212 | 212 | 40 | 40 |

Cap draws are games that hit the ply cap; they score half a point and are shown apart from real draws.

## Bots (over every game in this run)

| Bot | Games | Moves | Avg loss | Hang games | Mate-in-1 chances | Missed | Miss rate |
|---|---|---|---|---|---|---|---|
| b0100 | 40 | 4229 | 239 | 40 | 19 | 19 | 100.0% |
| b0200 | 120 | 11522 | 228 | 120 | 87 | 81 | 93.1% |
| b0300 | 40 | 3920 | 212 | 40 | 35 | 33 | 94.3% |
| b0400 | 40 | 3375 | 220 | 40 | 20 | 13 | 65.0% |

## Label rates (the coach's tags on flagged moves, per 100 bot moves; games with one in brackets)

| Bot | activeKing | allowMate | backRank | castleLost | castles | centerPawn | develops | discovered | exchange | forcesMate | fork | hang | kingCenter | kingUp | mateDone | mateThreat | missedDiscovered | missedExchange | missedFork | missedFree | missedMate | missedPin | missedRemove | missedSkewer | opposition | oppositionWin | passer | passerAllowed | pin | pushPasser | removeDefender | saves | shield | skewer | stalemate | stopsMate | threat | trade | undeveloped | win-discovered | win-exchange | win-fork | win-free | win-material | win-pin | win-removeDefender |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| b0100 | 0.0 [0] | 3.5 [26] | 0.1 [2] | 0.1 [4] | 0.0 [0] | 0.0 [0] | 0.1 [6] | 0.0 [1] | 0.4 [10] | 1.1 [5] | 0.3 [9] | 4.0 [37] | 0.0 [0] | 7.6 [35] | 0.0 [0] | 0.3 [6] | 0.0 [1] | 0.2 [7] | 0.2 [8] | 8.0 [40] | 0.9 [16] | 0.0 [1] | 0.5 [16] | 0.0 [1] | 0.0 [2] | 0.3 [7] | 1.2 [18] | 3.0 [32] | 0.1 [4] | 1.5 [20] | 0.5 [17] | 1.8 [33] | 0.1 [2] | 0.1 [3] | 0.0 [0] | 0.0 [2] | 5.6 [40] | 1.1 [28] | 0.0 [0] | 0.0 [1] | 0.2 [7] | 0.0 [1] | 3.3 [39] | 4.5 [33] | 0.1 [3] | 0.0 [2] |
| b0200 | 0.1 [6] | 1.6 [49] | 0.1 [6] | 0.1 [5] | 0.0 [5] | 0.0 [2] | 0.1 [10] | 0.0 [3] | 0.3 [23] | 2.6 [40] | 0.2 [24] | 3.1 [109] | 0.0 [3] | 5.9 [90] | 0.1 [6] | 0.2 [16] | 0.0 [5] | 0.2 [17] | 0.3 [24] | 8.8 [119] | 2.3 [65] | 0.1 [8] | 0.3 [32] | 0.1 [9] | 0.1 [6] | 0.3 [22] | 2.2 [59] | 1.7 [63] | 0.1 [6] | 2.5 [70] | 0.3 [28] | 2.1 [95] | 0.0 [2] | 0.1 [7] | 0.0 [3] | 0.1 [11] | 4.6 [111] | 1.1 [76] | 0.0 [1] | 0.0 [2] | 0.1 [10] | 0.0 [1] | 3.6 [112] | 6.0 [98] | 0.0 [1] | 0.1 [8] |
| b0300 | 0.1 [3] | 0.8 [14] | 0.1 [4] | 0.1 [3] | 0.0 [1] | 0.0 [0] | 0.1 [5] | 0.1 [2] | 0.2 [7] | 3.1 [12] | 0.3 [6] | 3.8 [40] | 0.0 [0] | 6.8 [34] | 0.1 [2] | 0.3 [8] | 0.1 [1] | 0.2 [8] | 0.3 [8] | 6.8 [40] | 2.3 [22] | 0.1 [2] | 0.3 [11] | 0.1 [3] | 0.1 [2] | 0.3 [5] | 2.7 [27] | 1.0 [17] | 0.1 [2] | 3.7 [29] | 0.3 [9] | 2.3 [35] | 0.1 [2] | 0.2 [5] | 0.1 [2] | 0.1 [3] | 4.1 [39] | 1.3 [26] | 0.0 [1] | 0.0 [0] | 0.1 [4] | 0.0 [0] | 3.1 [38] | 5.2 [34] | 0.0 [1] | 0.0 [0] |
| b0400 | 0.0 [0] | 3.5 [21] | 0.1 [4] | 0.0 [1] | 0.0 [0] | 0.0 [1] | 0.0 [0] | 0.0 [0] | 0.2 [6] | 0.5 [9] | 0.4 [11] | 5.7 [39] | 0.0 [0] | 7.1 [28] | 0.2 [7] | 0.1 [4] | 0.0 [0] | 0.2 [6] | 0.2 [7] | 5.6 [36] | 1.0 [16] | 0.0 [1] | 0.2 [6] | 0.0 [0] | 0.1 [2] | 0.1 [4] | 0.9 [13] | 3.3 [25] | 0.0 [0] | 2.1 [16] | 0.3 [9] | 2.8 [32] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.1 [4] | 5.0 [35] | 0.9 [23] | 0.0 [0] | 0.0 [0] | 0.2 [5] | 0.1 [3] | 4.9 [37] | 7.6 [34] | 0.0 [1] | 0.2 [5] |

Every game with its moves and per-move labels is in `games.jsonl` in this folder.
