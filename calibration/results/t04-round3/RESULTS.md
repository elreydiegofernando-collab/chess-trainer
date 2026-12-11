# Calibration results: t04-round3

Status: finished. Games played: 120. Round: 3. Started 2026-12-11T22:34:12.303Z.
Seed `t04`, ply cap 300, label depth 12, bots.json sha256 `77bd888a39f5` (the roster used is saved here as bots.json). Positions: the 20 start positions, both colors.
Engines open at most at once: 2 (limit 2). Bot searches cut short by the safety cap: 0 (must be 0).
Average loss is per bot move in centipawns at depth 12. "Clamped" counts each move at most 1000 (this is the figure T05 compares); "unclamped" counts a mate-sized blunder at its full size.
Hang mark: the coach's own `hang` tag on the bot's move. "Line-based" is the earlier reading (the opponent's best line starts with a capture netting 3 or more, and the bot's evaluation fell 200 or more). Threat, trade and exchange are other coach tags; they do not count toward the mark.

## Marks (T04)

- MET: 400 v 200 scores 80.0% over 40 games (needs 60% or more) (score)
- MET: the 400 bot hangs a piece (coach tag hang) in 37 of 40 games (needs 34 or more). Reported, not counted: old line-based count 39, threat 31, trade 22, exchange 5 (hangs)
- not judged: the 100 bot had 5 mate-in-1 chances (needs 10 to judge) (mate100)
- MET: the 200 bot misses a mate in 1 in 55 of 58 chances (94.8%, needs 50% or more) (mate200)
- MET: the 300 bot misses a mate in 1 in 50 of 52 chances (96.2%, needs 50% or more) (mate300)
- Overall: unknown

## Pairs

| Pair | Games | Score (strong bot) | W | D | Cap draws | L | Avg plies | Strong avg loss (clamped / unclamped) | Weak avg loss (clamped / unclamped) | Strong hang games (coach tag) | Weak hang games (coach tag) | Strong line-based | Strong threat | Strong trade | Strong exchange |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| b0400 v b0200 | 40 | 80.0% | 24 | 16 | 0 | 0 | 111 | 185 / 3367 | 205 / 4144 | 37 | 30 | 39 | 31 | 22 | 5 |
| b0200 v b0100 | 40 | 53.8% | 3 | 29 | 8 | 0 | 218 | 236 / 5779 | 236 / 5842 | 37 | 39 | 40 | 39 | 29 | 10 |
| b0300 v b0200 | 40 | 52.5% | 2 | 34 | 4 | 0 | 203 | 221 / 6611 | 220 / 6552 | 37 | 37 | 40 | 38 | 33 | 5 |

Cap draws are games that hit the ply cap; they score half a point and are shown apart from real draws.

## Bots (over every game in this run)

| Bot | Games | Moves | Avg loss clamped | Avg loss unclamped | Hang games (coach tag) | Line-based | Threat games | Trade games | Exchange games | Mate-in-1 chances | Missed | Miss rate |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| b0100 | 40 | 4369 | 236 | 5842 | 39 | 40 | 38 | 22 | 12 | 5 | 5 | 100.0% |
| b0200 | 120 | 10653 | 224 | 5734 | 104 | 120 | 112 | 71 | 23 | 58 | 55 | 94.8% |
| b0300 | 40 | 4061 | 221 | 6611 | 37 | 40 | 38 | 33 | 5 | 52 | 50 | 96.2% |
| b0400 | 40 | 2229 | 185 | 3367 | 37 | 39 | 31 | 22 | 5 | 34 | 10 | 29.4% |

## Label rates (the coach's tags on flagged bot moves: moves per 100 bot moves, then [games with at least one])

| Bot | activeKing | allowMate | backRank | castleLost | castles | centerPawn | develops | discovered | exchange | forcesMate | fork | hang | kingCenter | kingUp | mateDone | mateThreat | missedDiscovered | missedExchange | missedFork | missedFree | missedMate | missedPin | missedRemove | missedSkewer | opposition | oppositionWin | passer | passerAllowed | pin | pushPasser | removeDefender | saves | shield | skewer | stalemate | stopsMate | threat | trade | twice | undeveloped | win-discovered | win-exchange | win-fork | win-free | win-material | win-pin | win-removeDefender | win-skewer |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| b0100 | 0.0 [0] | 4.6 [33] | 0.0 [1] | 0.0 [1] | 0.0 [0] | 0.0 [2] | 0.1 [3] | 0.1 [4] | 0.3 [12] | 0.1 [3] | 0.3 [9] | 3.3 [39] | 0.0 [0] | 6.6 [35] | 0.0 [0] | 0.3 [9] | 0.0 [1] | 0.1 [5] | 0.3 [8] | 8.3 [40] | 0.7 [13] | 0.1 [2] | 0.3 [11] | 0.1 [4] | 0.0 [0] | 0.1 [3] | 1.4 [17] | 3.4 [33] | 0.1 [3] | 1.1 [23] | 0.4 [12] | 1.7 [33] | 0.0 [0] | 0.1 [3] | 0.0 [1] | 0.1 [4] | 4.2 [38] | 0.8 [22] | 0.0 [0] | 0.0 [1] | 0.0 [0] | 0.1 [6] | 0.0 [1] | 3.5 [39] | 3.7 [36] | 0.1 [5] | 0.2 [7] | 0.0 [0] |
| b0200 | 0.1 [9] | 2.6 [68] | 0.1 [7] | 0.1 [6] | 0.0 [1] | 0.0 [2] | 0.1 [10] | 0.0 [2] | 0.2 [23] | 2.5 [26] | 0.4 [27] | 3.3 [104] | 0.0 [4] | 5.4 [86] | 0.0 [3] | 0.2 [13] | 0.0 [3] | 0.2 [19] | 0.2 [20] | 8.0 [117] | 1.9 [53] | 0.1 [4] | 0.3 [25] | 0.1 [5] | 0.0 [4] | 0.4 [20] | 2.1 [50] | 1.7 [67] | 0.1 [6] | 1.8 [56] | 0.4 [32] | 1.8 [84] | 0.0 [1] | 0.1 [9] | 0.0 [1] | 0.1 [6] | 4.7 [112] | 1.1 [71] | 0.0 [1] | 0.0 [1] | 0.0 [1] | 0.2 [15] | 0.1 [9] | 3.8 [108] | 5.0 [101] | 0.0 [2] | 0.1 [6] | 0.0 [0] |
| b0300 | 0.1 [5] | 1.4 [14] | 0.1 [3] | 0.0 [2] | 0.0 [0] | 0.0 [0] | 0.1 [3] | 0.0 [0] | 0.2 [5] | 5.8 [21] | 0.1 [6] | 3.2 [37] | 0.0 [0] | 5.9 [29] | 0.0 [2] | 0.0 [1] | 0.0 [0] | 0.2 [8] | 0.2 [8] | 6.7 [39] | 3.5 [32] | 0.1 [2] | 0.3 [8] | 0.0 [0] | 0.2 [2] | 0.5 [10] | 2.8 [24] | 1.6 [14] | 0.0 [2] | 2.9 [28] | 0.2 [7] | 1.8 [32] | 0.0 [0] | 0.1 [4] | 0.0 [0] | 0.0 [1] | 4.1 [38] | 1.4 [33] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.2 [7] | 0.0 [1] | 2.8 [33] | 5.4 [33] | 0.0 [1] | 0.0 [2] | 0.0 [0] |
| b0400 | 0.0 [0] | 0.2 [5] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.1 [2] | 0.1 [2] | 0.0 [0] | 0.3 [5] | 2.9 [27] | 0.2 [4] | 8.1 [37] | 0.0 [0] | 3.7 [19] | 1.1 [24] | 0.0 [1] | 0.0 [0] | 0.1 [3] | 0.1 [3] | 5.0 [33] | 2.2 [21] | 0.0 [1] | 0.2 [4] | 0.0 [1] | 0.1 [2] | 0.8 [8] | 1.1 [12] | 0.6 [9] | 0.0 [0] | 8.3 [24] | 0.6 [11] | 4.5 [35] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 4.1 [31] | 1.1 [22] | 0.0 [0] | 0.0 [0] | 0.0 [0] | 0.2 [4] | 0.1 [3] | 8.8 [40] | 11.6 [34] | 0.0 [1] | 0.4 [8] | 0.1 [2] |

Every game with its moves and per-move labels is in `games.jsonl` (kept gzipped outside the repo from now on).
