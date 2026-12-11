# Calibration results: t04-round2 (re-judged)

Re-judged from the saved per-move labels under the ruled hang measure (the coach's `hang` tag, 12/11/2026). Nothing was played again. The run's own RESULTS.md is unchanged. Older records have no unclamped loss, so that column repeats the clamped one.

Status: finished, re-judged. Games played: 120. Round: 2. Started 2026-12-11T21:50:37.513Z.
Seed `t04`, ply cap 300, label depth 12, bots.json sha256 `3b115f8161ec` (the roster used is saved here as bots.json). Positions: the 20 start positions, both colors.
Engines open at most at once: 2 (limit 2). Bot searches cut short by the safety cap: 0 (must be 0).
Average loss is per bot move in centipawns at depth 12. "Clamped" counts each move at most 1000 (this is the figure T05 compares); "unclamped" counts a mate-sized blunder at its full size.
Hang mark: the coach's own `hang` tag on the bot's move. "Line-based" is the earlier reading (the opponent's best line starts with a capture netting 3 or more, and the bot's evaluation fell 200 or more). Threat, trade and exchange are other coach tags; they do not count toward the mark.

## Marks (T04)

- MET: 400 v 200 scores 95.0% over 40 games (needs 60% or more) (score)
- NOT MET: the 400 bot hangs a piece (coach tag hang) in 28 of 40 games (needs 34 or more). Reported, not counted: old line-based count 35, threat 17, trade 4, exchange 2 (hangs)
- MET: the 100 bot misses a mate in 1 in 19 of 19 chances (100.0%, needs 50% or more) (mate100)
- MET: the 200 bot misses a mate in 1 in 44 of 48 chances (91.7%, needs 50% or more) (mate200)
- MET: the 300 bot misses a mate in 1 in 33 of 35 chances (94.3%, needs 50% or more) (mate300)
- Overall: not met

## Pairs

| Pair | Games | Score (strong bot) | W | D | Cap draws | L | Avg plies | Strong avg loss (clamped / unclamped) | Weak avg loss (clamped / unclamped) | Strong hang games (coach tag) | Weak hang games (coach tag) | Strong line-based | Strong threat | Strong trade | Strong exchange |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| b0400 v b0200 | 40 | 95.0% | 36 | 4 | 0 | 0 | 68 | 135 / 135 | 187 / 187 | 28 | 29 | 35 | 17 | 4 | 2 |
| b0200 v b0100 | 40 | 55.0% | 4 | 34 | 2 | 0 | 211 | 241 / 241 | 239 / 239 | 38 | 37 | 40 | 39 | 29 | 11 |
| b0300 v b0200 | 40 | 52.5% | 2 | 36 | 2 | 0 | 196 | 212 / 212 | 212 / 212 | 40 | 39 | 40 | 39 | 26 | 7 |

Cap draws are games that hit the ply cap; they score half a point and are shown apart from real draws.

## Bots (over every game in this run)

| Bot | Games | Moves | Avg loss clamped | Avg loss unclamped | Hang games (coach tag) | Line-based | Threat games | Trade games | Exchange games | Mate-in-1 chances | Missed | Miss rate |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| b0100 | 40 | 4229 | 239 | 239 | 37 | 40 | 40 | 28 | 10 | 19 | 19 | 100.0% |
| b0200 | 120 | 9510 | 221 | 221 | 106 | 119 | 108 | 75 | 22 | 48 | 44 | 91.7% |
| b0300 | 40 | 3920 | 212 | 212 | 40 | 40 | 39 | 26 | 7 | 35 | 33 | 94.3% |
| b0400 | 40 | 1377 | 135 | 135 | 28 | 35 | 17 | 4 | 2 | 42 | 6 | 14.3% |

## Label rates (the coach's tags on flagged bot moves: moves per 100 bot moves, then [games with at least one])

| Bot | activeKing | allowMate | backRank | castleLost | castles | centerPawn | develops | discovered | exchange | forcesMate | fork | hang | kingCenter | kingUp | mateDone | mateThreat | missedDiscovered | missedExchange | missedFork | missedFree | missedMate | missedPin | missedRemove | missedSkewer | opposition | oppositionWin | passer | passerAllowed | pin | pushPasser | removeDefender | saves | shield | skewer | stalemate | stopsMate | threat | trade | twice | undeveloped | win-discovered | win-exchange | win-fork | win-free | win-material | win-pin | win-removeDefender |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| b0100 | 0.0 [0] | 3.5 [26] | 0.1 [2] | 0.1 [4] | 0.0 [0] | 0.0 [0] | 0.1 [6] | 0.0 [1] | 0.4 [10] | 1.1 [5] | 0.3 [9] | 4.0 [37] | 0.0 [0] | 7.6 [35] | 0.0 [0] | 0.3 [6] | 0.0 [1] | 0.2 [7] | 0.2 [8] | 8.0 [40] | 0.9 [16] | 0.0 [1] | 0.5 [16] | 0.0 [1] | 0.0 [2] | 0.3 [7] | 1.2 [18] | 3.0 [32] | 0.1 [4] | 1.5 [20] | 0.5 [17] | 1.8 [33] | 0.1 [2] | 0.1 [3] | 0.0 [0] | 0.0 [2] | 5.6 [40] | 1.1 [28] | 0.0 [0] | 0.0 [0] | 0.0 [1] | 0.2 [7] | 0.0 [1] | 3.3 [39] | 4.5 [33] | 0.1 [3] | 0.0 [2] |
| b0200 | 0.0 [4] | 2.5 [71] | 0.2 [8] | 0.1 [5] | 0.1 [5] | 0.0 [2] | 0.1 [13] | 0.0 [3] | 0.3 [22] | 1.2 [21] | 0.3 [21] | 3.4 [106] | 0.0 [3] | 6.2 [72] | 0.0 [4] | 0.2 [15] | 0.0 [3] | 0.3 [19] | 0.3 [16] | 7.9 [112] | 1.7 [42] | 0.1 [8] | 0.3 [30] | 0.1 [9] | 0.1 [4] | 0.3 [19] | 1.5 [42] | 1.7 [57] | 0.1 [9] | 1.8 [50] | 0.5 [30] | 2.1 [85] | 0.0 [1] | 0.1 [5] | 0.0 [0] | 0.2 [12] | 4.5 [108] | 1.2 [75] | 0.0 [1] | 0.0 [1] | 0.0 [2] | 0.1 [7] | 0.0 [1] | 3.8 [93] | 5.5 [90] | 0.0 [0] | 0.1 [8] |
| b0300 | 0.1 [3] | 0.8 [14] | 0.1 [4] | 0.1 [3] | 0.0 [1] | 0.0 [0] | 0.1 [5] | 0.1 [2] | 0.2 [7] | 3.1 [12] | 0.3 [6] | 3.8 [40] | 0.0 [0] | 6.8 [34] | 0.1 [2] | 0.3 [8] | 0.1 [1] | 0.2 [8] | 0.3 [8] | 6.8 [40] | 2.3 [22] | 0.1 [2] | 0.3 [11] | 0.1 [3] | 0.1 [2] | 0.3 [5] | 2.7 [27] | 1.0 [17] | 0.1 [2] | 3.7 [29] | 0.3 [9] | 2.3 [35] | 0.1 [2] | 0.2 [5] | 0.1 [2] | 0.1 [3] | 4.1 [39] | 1.3 [26] | 0.0 [0] | 0.0 [1] | 0.0 [0] | 0.1 [4] | 0.0 [0] | 3.1 [38] | 5.2 [34] | 0.0 [1] | 0.0 [0] |
| b0400 | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.2 [3] | 0.1 [2] | 0.9 [13] | 0.0 [0] | 0.1 [2] | 6.0 [36] | 0.1 [1] | 5.5 [28] | 0.0 [0] | 2.0 [5] | 2.6 [36] | 0.0 [0] | 0.0 [0] | 0.1 [2] | 0.1 [2] | 3.1 [23] | 3.7 [23] | 0.1 [1] | 0.5 [4] | 0.1 [1] | 0.1 [1] | 0.4 [2] | 0.4 [3] | 0.4 [4] | 0.0 [0] | 3.7 [9] | 0.3 [4] | 7.5 [32] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 1.6 [17] | 0.3 [4] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.7 [8] | 0.1 [1] | 7.7 [37] | 6.7 [25] | 0.2 [2] | 0.5 [7] |

Every game with its moves and per-move labels is in `games.jsonl` (kept gzipped outside the repo from now on).
