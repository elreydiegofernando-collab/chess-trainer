# Engine probe (PC)

Written by scripts/engine-probe.mjs on 12/11/2026. Numbers and the engine's own option lines only.

- Engine: Stockfish 18 lite single build (the npm package build, same as site/vendor/stockfish/)
- CPU: Intel(R) Core(TM) Ultra 7 155H, 22 logical cores (the engine uses 1 thread)
- Node: v22.18.0
- Hash cleared before every search; MultiPV 1; full strength

## UCI_Elo range (from the engine's own option line)

- UCI_Elo min 1320, max 3190

## Nodes per second (200000 nodes per position)

Median: 648113 nodes per second. Slowest: 449871. Fastest: 925472.

| Position | Nodes per second | Milliseconds |
|---|---|---|
| 1 | 511699 | 391 |
| 2 | 449871 | 445 |
| 3 | 498243 | 401 |
| 4 | 648113 | 309 |
| 5 | 496454 | 403 |
| 6 | 641815 | 312 |
| 7 | 682253 | 293 |
| 8 | 925472 | 216 |
| 9 | 911725 | 219 |
| 10 | 690733 | 290 |

## Time to reach a fixed depth (milliseconds)

| Depth | Median | Slowest |
|---|---|---|
| 10 | 24 | 45 |
| 12 | 46 | 130 |
| 14 | 167 | 517 |

| Depth | P1 | P2 | P3 | P4 | P5 | P6 | P7 | P8 | P9 | P10 |
|---|---|---|---|---|---|---|---|---|---|---|
| 10 | 12 | 42 | 24 | 13 | 32 | 45 | 7 | 14 | 22 | 34 |
| 12 | 27 | 62 | 130 | 41 | 91 | 75 | 10 | 39 | 36 | 46 |
| 14 | 73 | 167 | 221 | 176 | 517 | 84 | 20 | 151 | 38 | 210 |

## Option lines the engine printed for the `uci` command

```
option name Threads type spin default 1 min 1 max 1
option name Hash type spin default 16 min 1 max 33554432
option name Clear Hash type button
option name Ponder type check default false
option name MultiPV type spin default 1 min 1 max 256
option name Skill Level type spin default 20 min 0 max 20
option name Move Overhead type spin default 10 min 0 max 5000
option name nodestime type spin default 0 min 0 max 10000
option name UCI_Chess960 type check default false
option name UCI_LimitStrength type check default false
option name UCI_Elo type spin default 1320 min 1320 max 3190
option name UCI_ShowWDL type check default false
option name EvalFile type string default nn-9067e33176e8.nnue
option name EvalFileSmall type string default <empty>
```
