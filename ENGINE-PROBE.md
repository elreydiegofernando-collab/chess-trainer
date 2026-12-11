# Engine probe (PC)

Written by scripts/engine-probe.mjs on 12/11/2026. Numbers and the engine's own option lines only.

- Engine: Stockfish 18 lite single build (the npm package build, same as site/vendor/stockfish/)
- CPU: Intel(R) Core(TM) Ultra 7 155H, 22 logical cores (the engine uses 1 thread)
- Node: v22.18.0
- Hash cleared before every search; MultiPV 1; full strength

## UCI_Elo range (from the engine's own option line)

- UCI_Elo min 1320, max 3190

## Nodes per second (200000 nodes per position)

Median: 753204 nodes per second. Slowest: 507298. Fastest: 950564.

| Position | Nodes per second | Milliseconds |
|---|---|---|
| 1 | 507298 | 394 |
| 2 | 671112 | 298 |
| 3 | 660955 | 303 |
| 4 | 776176 | 258 |
| 5 | 675367 | 296 |
| 6 | 753204 | 266 |
| 7 | 824530 | 243 |
| 8 | 950564 | 210 |
| 9 | 885789 | 226 |
| 10 | 696060 | 287 |

## Time to reach a fixed depth (milliseconds)

| Depth | Median | Slowest |
|---|---|---|
| 10 | 23 | 45 |
| 12 | 43 | 114 |
| 14 | 170 | 501 |

| Depth | P1 | P2 | P3 | P4 | P5 | P6 | P7 | P8 | P9 | P10 |
|---|---|---|---|---|---|---|---|---|---|---|
| 10 | 13 | 42 | 20 | 14 | 28 | 45 | 7 | 23 | 24 | 22 |
| 12 | 22 | 72 | 114 | 43 | 88 | 61 | 11 | 23 | 27 | 41 |
| 14 | 66 | 175 | 213 | 185 | 501 | 102 | 26 | 149 | 35 | 170 |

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
