# Chess Trainer

A phone-friendly chess app for learning, running in the browser. Play full games
against the Stockfish engine (or a friend, pass and play), work through a
beginner-to-master lesson roadmap with daily review, then copy the game and paste
it to Claude in chat for a beginner-friendly review.

**Open it: https://elreydiegofernando-collab.github.io/chess-trainer/**

No accounts, no ads, no tracking, no API keys, no cost. Progress is saved in your
browser on that device. After the first visit it works offline. The one thing that needs a
connection is Drills > Check my real games: it reads public games from chess.com or
Lichess for the username typed there, and sends that username to that site only.

## Put it on your home screen

- **iPhone (Safari):** Share, then **Add to Home Screen**.
- **Android (Chrome):** the menu, then **Install app** (or **Add to Home screen**).

It then opens full screen like an app. On iPhone, keep it on the home screen:
Safari can clear saved progress for websites that are not visited for a while,
but not for home-screen apps.

## How to use

1. **Set up the game** (below the board on a phone, beside it on a computer):
   - **Opponent:** *Computer* or *Pass & play* (you move both sides).
   - **You play:** White or Black (against the computer).
   - **Difficulty:** Very easy to Very hard. You can change it mid-game; it affects
     the engine's next move.
   - **Practice:** checkmate drills (K+Q, K+R, two rooks) and a K+P endgame.
   - **Coach mode** grades each of your moves (Best, Good, Inaccuracy, Mistake,
     Blunder) and says why in plain words, right under the board: which piece is
     hanging, the fork or pin you walked into, the checkmate you missed, and so
     on. It names the better move (green arrow), says why it is better, and links
     the lesson that teaches the idea. Before a big mistake it offers **Take it
     back**. The **Checks · Captures · Threats** reminder shows before each of
     your moves.
   - The coach only claims a reason when the engine's line shows it. When there
     is no clear reason, it says so: "The engine prefers Nf3. It keeps more of an
     edge (+0.8 instead of +0.1)."
2. **Play.** Tap a piece to see its legal moves (dot = move, ring = capture), then
   tap the square. Pawns reaching the last rank show a promotion picker. The panel
   tracks the opening, the move list, captured material and the engine's evaluation.
3. **Controls** under the board: **New**, **Undo** (or the Left-arrow key on a
   keyboard), **Flip**, **Hint** (draws the engine's suggestion as an arrow, with
   a **Why this move?** button).
   The board is flat, seen from straight above, and every move slides
   (`site/js/flat.js`, pieces drawn in `site/js/pieces.js`): drag a piece or tap it and
   then tap where it goes. **3D** shows a real 3D board (`site/js/board3d.js`),
   **2D** brings the flat one back.
4. **Show me** steps through the engine's line on the board, one move at a time:
   how your move gets punished, and how the better move plays out. **Done** goes
   back to the real game.
5. **Review my game (engine)** marks blunders, mistakes and inaccuracies, says why
   for each one, shows the better move, and can save any of them as a puzzle for
   your daily review.
6. **Tip cards:** each game starts with one short tip from the lessons at your
   Learn level. When the same kind of mistake keeps coming back in your games,
   the card shows a tip and the lesson for it. Tap × to put it away.
7. **Review with Claude:** tap **Copy game for Claude review**, switch to your
   Claude chat, and paste. Claude gets the full game (PGN), result and final
   position, with a prompt asking it to coach you. **Copy PGN** and **Copy FEN**
   are there for the raw records. If the browser blocks copying, the text appears
   on screen, selected, so you can copy it yourself.
8. **Lessons tab (opens first):** 336 hands-on lessons on the board: 27 on the basics, 113 in
   five levels from 900 to 2400 (patterns, plans, endings), 39 on openings and the plan after them, with the
   reason for every move, 28 famous games where you guess the
   big move, and 129 on one skill at a time (seeing the board and what he wants, seeing moves ahead, whole games, defending, attacks by pawn shape,
   plans by pawn shape, endings to win and to hold, checkmates by name, trades, the clock, mixed checkups).
   Watch it, do it, then prove it. **Drills > Today's checkup** is ten mixed questions, a new set each day.
   **Drills > See ahead** gives you the moves in words and asks what comes next.
9. **Study tab:** a 12-level roadmap (each level unlocks when the one before it is
   done), lessons, **Daily review** (spaced repetition of lesson ideas and puzzles),
   a reference of every kind of blunder, and a study plan.

## How it's built

- Plain HTML, CSS and JavaScript with no build step. `site/` is exactly what
  GitHub Pages serves.
- **Stockfish 18** (lite, single-threaded WebAssembly) runs in a Web Worker
  (`site/js/engine.js`). It is the single-threaded build because GitHub Pages
  cannot send the cross-origin isolation headers the multi-threaded build needs.
- **chess.js 1.4.0** (`site/vendor/chess.js`) handles the rules, legal moves,
  check, mate and draws, and PGN/FEN.
- **The coach** (`site/js/why.js`) reads the engine's lines (several lines before
  your move, the best line after it; `site/js/uci.js` reads them) and finds the
  reason with chess.js. It searches your position while you think, so an
  explanation shows in about a second, even on a phone. `site/js/tips.js` picks
  the tip cards and keeps your mistake history in this browser.
- The pieces come from a small subset of **Noto Sans Symbols 2** so they look the
  same on every phone.
- A service worker (`site/sw.js`) keeps a copy of everything for offline use.
- Every push to `main` deploys through GitHub Actions
  (`.github/workflows/deploy.yml`), which also checks the site files and gives each
  deploy a fresh offline cache.
- Search engines are asked not to list it (a `noindex` robots meta tag, plus a
  `robots.txt`).

## Run it on a computer

Needs Node.js 18 or newer. Nothing to install:

```
npm start
```

Then open http://localhost:8080/. `npm run check` checks that every site file
exists and is in the offline list.

`npm test` (after `npm install` once) runs the coach against the real engine on
known positions (a fork, a pin, a skewer, a hanging piece, a back-rank mate, a
missed mate in 1, an early queen, a missed free capture, a quiet move where only
the honest "the engine prefers" line should show, and more). Each must give the
expected reason.

To update chess.js or Stockfish: change the version in `package.json`, run
`npm install`, then `npm run vendor` to copy the new files into `site/vendor/`.

## Licenses

- This app's own code: ISC, see `LICENSE`.
- Stockfish 18, via Stockfish.js 18.0.8 (`site/vendor/stockfish/`): GNU GPL v3,
  full text in `site/vendor/stockfish/Copying.txt`. The files are unmodified from
  the npm package. Source code:
  [Stockfish.js v18.0.8](https://github.com/nmrugg/stockfish.js/tree/v18.0.8) and
  [Stockfish 18](https://github.com/official-stockfish/Stockfish/tree/sf_18);
  details and checksums in `site/vendor/stockfish/SOURCE.md`.
- chess.js 1.4.0 (`site/vendor/chess.js`): BSD 2-Clause, notice inside the file.
  Source: https://github.com/jhlywa/chess.js
- three.js r170 (`site/vendor/three/`): MIT, see `site/vendor/three/LICENSE.txt`.
  Source: https://github.com/mrdoob/three.js
- Noto Sans Symbols 2, chess glyph subset (`site/vendor/fonts/`): SIL Open Font
  License 1.1, see `site/vendor/fonts/OFL.txt`. Source:
  https://github.com/notofonts/symbols

## History

This started as an offline Electron desktop app; the first commit in this
repository is that version, where Stockfish ran in Electron's main process
(`main.js`, `preload.js`). The web version replaced that shell with the Web Worker
and reworked the layout for phones.
