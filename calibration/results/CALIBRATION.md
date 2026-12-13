# T05 calibration record: the 100 to 1300 bots, the join and the spot checks

This is the record of T05, written so that a reader can follow it without the chat. All times are ET. Every figure comes from the results folders named here (each holds RESULTS.md, summary.json, meta.json, results.csv and the roster it used as bots.json; the games themselves, `games.jsonl`, are not kept in the repository).

## Result in one paragraph

After three tuning sittings the final roster (below) meets all 24 counted T05 marks, judged together in `t05s3-combined`. The loss drop and the pin or discovered figures are report only (the owner's rulings, below). The 400 bot changed in sitting 3, so its 400 v 200 pair was run again as its own sitting 4 on the final roster: 63.7%, 37 hang games, every T04 mark met (the section "400 v 200 confirmation (S3)"). T05 is complete.

## The sittings

A sitting is at most 3 tuning rounds and 240 minutes of games, kept in `calibration/sitting.json` (the closed ones in `sitting-1.json`, `sitting-2.json`, `sitting-3.json`). The numbering below follows those records.

| Sitting | Rounds and results folders | Dates (start) | Minutes | Code (frozen copy) |
|---|---|---|---|---|
| 1 (T04) | `t04-round1`, `t04-round2`, `t04-round3`: the 400 v 200 pair and the random bots, before T05 | 12/11/2026 | 46.7 | the T04 commits |
| 2 (T05) | `t05-round1` (521 games, stopped by the STOP file), `t05-round2` (13 pairs), `t05-round3` (5 pairs plus spot checks and held-out games); `t05-combined` pools rounds 2 and 3 | round 1 11:39 PM on 12/11, round 2 4:53 PM and round 3 6:27 PM on 12/12 | 87.6, 92.5, 58.9 (239.0 in all) | round 1 on commit 4525727; rounds 2 and 3 on commit 72966a1 (frozen copy of that commit). Round 1 ran on older code, so it is not pooled with rounds 2 and 3 |
| 3 (T05) | `t05s3-round1` (13 pairs, 520 games), `t05s3-round2` (8 pairs, 320 games), `t05s3-round3` (8 pairs plus spot checks and held-out games); `t05s3-after-r2` is the interim combine of rounds 1 and 2; `t05s3-combined` is the final judgment | round 1 8:01 PM, round 2 9:33 PM and round 3 10:28 PM on 12/12 | 88.9, 52.3, 73.0 (214.2 in all) | commit f20c38d1e8698a35c68f4a6a6a8c913bffd19a42 (frozen copy of that commit) |
| 4 (S3 confirmation) | `t05-confirm-400v200`: the 400 v 200 pair, 200 v 100 and 300 v 200 on the final roster (T04 marks, seed `t05-confirm`), 120 games | 3:01 PM on 12/13/2026 | 15.0 | commit 528e76d208e007e60a1986838ba2305f592a72a3 (frozen copy of that commit) |

Seed `t05`, ply cap 300, label depth 12, two engines at most, 20 start positions both colors (40 games a pair), 5 held-out positions reported apart. Every run's meta.json records its source commit, its code hashes and its positions hash.

What sitting 2 reached: 21 of 27 marks met (the pin or discovered pair and three more were open). Sitting 3 started from sitting 2's last roster and met everything that stayed counted.

## The final roster (what changed from the T03 starting values)

The roster is the 100 to 1300 profiles in `site/data/bots.json`. Sitting 3 was judged against the tuning roster file `s3-round3-bots.json` (round 3 of sitting 3, sha256 starting `1f1992e5636e`, the same hash the combine recorded). `site/data/bots.json` equals that file in every profile and every other field; only its top-level `note` text differs (the note was rewritten afterwards to say what is tuned). The 1400 and up engine bots, every node budget, and every card text are unchanged from T03.

Knobs: `mistakeChance` is the chance a move is a deliberate mistake; `temperature` spreads the choice among the engine's candidates (a lower number is sharper); `capturePull` raises the weight of captures; kinds are the weights of the mistake kinds. Where a bot is not listed, it is unchanged.

| Bot | T03 starting values | Final |
|---|---|---|
| 100 Pip | capturePull 1.5 | capturePull 0 |
| 200 Dot | capturePull 3 | unchanged |
| 300 Fizz | capturePull 5 | capturePull 10 |
| 400 Wobble | mistakeChance .6, temperature 300 (T04 set .45 and 60 before T05) | mistakeChance .5, temperature 60, kinds hangs 11, mate1 6, fork 4, pin 1 (were 5, 2, 2, 1) |
| 500 Nutmeg | mistakeChance .52, temperature 260 | mistakeChance .47, temperature 80 |
| 600 Tilly | mistakeChance .45, temperature 220, kinds mate1 2 | mistakeChance .41, temperature 50, kinds mate1 .5 |
| 700 Jory | mistakeChance .38, temperature 190 | mistakeChance .38, temperature 60 |
| 800 Biscuit | mistakeChance .3 | mistakeChance .24 |
| 900 Clover | mistakeChance .25, temperature 130 | mistakeChance .22, temperature 165 |
| 1000 Hazel | temperature 105, kinds hangs 2 | temperature 150, kinds hangs 1.2 |
| 1100 Rusty | | unchanged |
| 1200 Willa | mistakeChance .12, kinds fork 1, pin 3, pinNext 2, discovered 2 | mistakeChance .27, kinds fork .5, pin 4, pinNext 2, discovered 4 |
| 1300 Maple | mistakeChance .08, kinds fork 1, pin 3, pinNext 2, discovered 2 | mistakeChance .29, kinds fork 1, pin 4, pinNext 2, discovered 4 |

What drove the shape (from the saved games): about 95% of the 400 to 700 bots' mistakes are hanging a piece, so mistake rate and hang games are one lever for them; temperature changes the normal moves without moving the hang tags; the pair scores follow the gap in mistake rate more than the gap in average loss.

## Final judgment: `t05s3-combined`

Judged together from the saved per-move labels of the three runs of sitting 3 (590 games). Each pair comes from the run that played it most and only when both bots equal the final roster: 300 v 100, 200 v 100, 1300 v 1100 and 1400 v 1300 from round 1, 800 v 600 from round 2, and the other eight pairs from round 3. Note: `COMBINED.md` in that folder was written before the 12/13 loss ruling, so it still lists the loss drop as "NOT MET" and says "Overall: not met". Without the loss drop, which is now report only, every counted mark is met: **24 of 24**.

Scores of the strong bot over 40 games (each needs 60% or more):

| Pair | Score | Pair | Score |
|---|---|---|---|
| 300 v 100 | 60.0% | 800 v 600 | 72.5% |
| 400 v 200 | 71.3% | 900 v 700 | 65.0% |
| 500 v 300 | 67.5% | 1000 v 800 | 65.0% |
| 600 v 400 | 60.0% | 1100 v 900 | 81.3% |
| 700 v 500 | 71.3% | 1200 v 1000 | 93.8% |
| | | 1300 v 1100 | 73.8% |

Other counted marks:
- The join: the 1300 bot scores 31.3% against the 1400 bot (needs 20% to 50%).
- Hang a piece (the coach's `hang` tag, needs 34 or more of 40 games): the 400, 500, 600 and 700 bots 36, 38, 39 and 38.
- Fewer hang games than the lowest of those four (36): the 800, 900, 1000 and 1100 bots 32, 33, 33 and 28.
- Missed fork or skewer, the 800 to 1100 bots pooled per chance: 17 of 45 chances (37.8%; needs 30% or more).
- Missed mate in 1 (needs 50% or more): the 100 bot 12 of 12, the 200 bot 214 of 219 (97.7%), the 300 bot 118 of 127 (92.9%).

Two marks sit on the edge: 300 v 100 and 600 v 400 are both exactly 60.0%. 300 v 100 is a replay of random bots and is exact; 600 v 400 is a 40-game score.

## Report only (shown in every report, never counted)

Average loss per move at depth 12, clamped at 1000 (unclamped in brackets), the T05 loss ladder:

| 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 1000 | 1100 | 1200 | 1300 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 251 (10273) | 254 (9314) | 197 (7115) | 172 (3354) | 148 (2940) | 132 (2590) | 135 (2644) | 112 (1983) | 113 (2316) | 104 (1827) | 91 (1869) | 82 (1331) | 83 (2235) |

It does not drop at 100 to 200, 600 to 700, 800 to 900 and 1200 to 1300, each by 1 to 3 points. The old rule was that it must drop at every step.

Pin or discovered attack walked into (the old goal was 25% or more of games): the 1200 bot 3 of 40 games (7.5%), the 1300 bot 8 of 80 games (10.0%).

Spot checks, 10 games each (the engine bots; the strong bot's score): 1600 v 1400 75.0% (7 wins, 1 draw, 2 losses); 2000 v 1800 90.0% (8, 2, 0); 2400 v 2200 70.0% (6, 2, 2); 2800 v 2600 85.0% (7, 3, 0).

Held-out positions, 10 games each (the 5 positions never used to tune): 400 v 200 65.0%; 800 v 600 60.0%; 1300 v 1100 40.0%.

## The owner's rulings that shaped the marks

- 12/12/2026, fork or skewer: the mark is counted per chance, with the 800 to 1100 bots pooled. A chance is a bot move the coach tags missedFork or missedSkewer (missed) or win-fork or win-skewer (found). The mark needs at least 30% missed, and is judged only when every pair of those bots has its 40 games and the pool has at least 10 chances. The per-bot and per-game figures are reported only.
- 12/12/2026, pin or discovered for the 1200 and 1300 bots: report only. After sitting 2 the picker could not reach it by weights (5.0% and 7.5% of games); it is to be revisited with the coach change CHANGE-01.
- 12/13/2026, the loss drop: report only. After sitting 3 the evidence was that a bot whose settings did not change moved 4 to 13 points of average loss with its opponents, while the steps that failed missed by 1 to 3 points, so at those steps the mark measured the opponents, not the bot. The ladder stays in every report, and the score marks carry the order of strength.

## 400 v 200 confirmation (S3)

**Done. Verdict: all T04 marks met on the final roster.** The 400 bot changed in sitting 3 (the hang kind weights and the mistake chance, above), so its 400 v 200 marks were run again on the final roster, as its own new sitting and as measurement only (not a tuning round).

- Results folder: `t05-confirm-400v200`. Sitting 4, round 1 (the record is `calibration/sitting.json`; sitting 3's record was kept as `sitting-3.json`).
- Frozen copy: commit 528e76d208e007e60a1986838ba2305f592a72a3 (the commit that holds the final roster and this record up to this point).
- Started 3:01 PM ET on 12/13/2026; 15.0 minutes; 120 games; exit code 0, "all marks met".
- Mark set T04 (`--marks t04`), seed `t05-confirm` (different games from the tuning sittings, which used seed `t05`), ply cap 300, the default T04 pairs: 400:200, 200:100 and 300:200, 40 games each. The roster's sha256 starts `7d24a52d45e2` at the start and in meta.json, the same as `site/data/bots.json` at that commit.

Every T04 mark:
- 400 v 200: the 400 bot scores 63.7% over 40 games (14 wins, 22 draws, 1 cap draw, 3 losses; needs 60% or more). MET.
- The 400 bot hangs a piece (the coach's `hang` tag) in 37 of 40 games (needs 34 or more). MET.
- Missed mate in 1 (needs 50% or more): the 100 bot 20 of 20 chances (100.0%), the 200 bot 149 of 163 (91.4%), the 300 bot 27 of 29 (93.1%). All MET.

Compared with the tuning: sitting 3's 400 v 200 pair scored 71.3% (hang 36 of 40) and its held-out 400 v 200 games 65.0% (10 games). The confirmation's 63.7% is lower but still over 60%, in line with the held-out figure and within the noise of a 40-game score (about 7 points either side). It has about 4 points of room, so this mark is the closest to its edge of the ones this record shows besides the two at exactly 60.0%.

**T05 is complete on the records:** 24 of 24 counted marks met in `t05s3-combined`, the T04 marks of the 400 bot confirmed on the final roster, and the report-only figures recorded above.

## By-product

`calibration/positions-by-tag.jsonl`: positions from our own bots' games where the coach's tags show a fork, pin, skewer, discovered attack, removed defender, exchange, back-rank mate or mate available (found, missed, or allowed to the opponent), made by `scripts/positions-by-tag.mjs` from sitting 2 rounds 2 and 3 and all of sitting 3. The format and the per-tag limit are in the script's header.
