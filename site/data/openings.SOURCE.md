# Opening list: source note

Built by `scripts/build-openings.mjs` from public opening files. Nothing else is copied.

- Source repository: https://github.com/lichess-org/chess-openings
- License: CC0-1.0 (public domain dedication). No permission is needed to copy, change or use it; the source is named here anyway.
- Source commit: 48a8c0e733facfdc9a3723fe882e51ec28014074
- Files copied, with the SHA-256 of each:
  - a.tsv: 3282e4c9155289a29224f9a85fba0decb46efa35c2fa5e39662d2ac48fb0f793 (823 rows)
  - b.tsv: 2744a3890879bd9dce79093147fe5b6c3a9d9d42a3388af698e67b6829be1c48 (781 rows)
  - c.tsv: 447bbd4b15d68067b150faf12bf66aa14b18582cf80d736aaa7c0081131806ef (1250 rows)
  - d.tsv: 1cf4057a8aece94f27bb3f278ad410ee2844831a642364eeceaafa091dbcceda (644 rows)
  - e.tsv: 48c6f6645b031a5937c8386839debab0e2e48837251687ba1afb6369677f8546 (367 rows)

Result: 3865 rows gave 3865 positions (0 rows reached a position another row also reaches; the row with more moves keeps the name).

Each key is made with chess.js from the row's moves by `positionKey()` in `site/js/core/openings.js`, the function the app uses. The files' own position column is not read.
