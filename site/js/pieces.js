// The flat chess pieces, drawn for this app. Every piece is one outline on a 100 by 100 square, so it stays clear at any size.
export const GLYPH = { p: '♟︎', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' };
export const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const ball = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0z`;
const bar = (x1, x2, y, h, r) => `M${x1 + r} ${y}H${x2 - r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}H${x1 + r}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
// body: the outline. shade: the darker side. cut: thin lines on top. dot: small solid marks.
const DRAW = {
  p: { body: `${ball(50, 31, 15)}${bar(33, 67, 44, 9, 4.5)}M59 50C59 63 65 70 72 77H28C35 70 41 63 41 50z${bar(22, 78, 76, 14, 6)}`, shade: 'M56 17.4A15 15 0 0 1 56 44.7C61 38 61 25 56 17.4zM54 53H59C59 63 65 70 72 76H62C57 70 54 63 54 53z', cut: 'M42 54H58' },
  r: { body: `M25 14H38V22H44V14H56V22H62V14H75V33L67 41V67L73 77H27L33 67V41L25 33z${bar(20, 80, 76, 14, 6)}`, shade: 'M66 14H75V33L67 41V67L73 76H63L58 67V41L66 33z', cut: 'M33 41H67M33 67H67' },
  n: { body: `M31 77C31 63 47 58 49 45C43 50 37 51 32 55C28 60 21 60 17 55C13 50 15 46 19 42L32 24C32 19 33 14 35 8L45 16C66 17 79 34 79 58C79 66 77 72 75 77z${bar(22, 82, 76, 14, 6)}`, shade: 'M58 20C71 26 79 40 79 58C79 66 77 72 75 76H65C69 68 71 60 70 50C69 38 65 28 58 20z', cut: 'M19 52L28 48.5', dot: `${ball(37, 31, 3.2)}${ball(22.5, 46, 1.9)}` },
  b: { body: `${ball(50, 13.5, 6)}M50 18C64 27 70 39 65 50C62 56 57 58 50 58C43 58 38 56 35 50C30 39 36 27 50 18z${bar(33, 67, 56, 9, 4.5)}M59 62C59 69 64 73 71 77H29C36 73 41 69 41 62z${bar(22, 78, 76, 14, 6)}`, shade: 'M56 23C66 31 69 41 65 50C63 54 60 56 56 57C61 47 61 34 56 23zM54 65H59C60 70 64 73 71 76H61C57 73 54 70 54 65z', cut: 'M57 29L48 42M42 66H58' },
  q: { body: `${ball(14, 29, 5.5)}${ball(32, 19, 5.5)}${ball(50, 14, 5.5)}${ball(68, 19, 5.5)}${ball(86, 29, 5.5)}M26 65L14 31L31 47L32 21L44 43L50 16L56 43L68 21L69 47L86 31L74 65C71 69 71 73 73 77H27C29 73 29 69 26 65z${bar(22, 78, 76, 14, 6)}`, shade: 'M69 47L86 31L74 65C71 69 71 73 73 76H63C62 72 62 69 64 65z', cut: 'M27 66C42 62 58 62 73 66' },
  k: { body: `M45.5 6H54.5V12.5H61V21H54.5V30H45.5V21H39V12.5H45.5zM50 26C58 27 60 36 55 42C64 30 85 32 84 47C83 58 73 63 72 77H28C27 63 17 58 16 47C15 32 36 30 45 42C40 36 42 27 50 26z${bar(22, 78, 76, 14, 6)}`, shade: 'M71 35.5C79 35 84.5 39 84 47C83 58 73 63 72 76H62C63 62 75 56 76 46C76 41 74.5 37.5 71 35.5z', cut: 'M29 67C42 62 58 62 71 67M50 44V62' },
};
// The drawing alone, for use inside another picture. The outline is painted first, so the shapes read as one piece.
export const art = (type) => { const d = DRAW[type]; return `<path class="po" d="${d.body}"/><path class="pf" d="${d.body}"/><path class="ps" d="${d.shade}"/><path class="ps" d="M27 84H73V90H27z"/>${d.cut ? `<path class="pc" d="${d.cut}"/>` : ''}${d.dot ? `<path class="pd" d="${d.dot}"/>` : ''}`; };
export const icon = (type, color) => `<svg class="pic ${color}" viewBox="0 0 100 100" aria-hidden="true">${art(type)}</svg>`;
// One piece on a board. The letter stays in the page for the 3D board, which reads it.
export const face = (type, color) => `<span class="piece ${color}" data-p="${color}${type}"><i>${GLYPH[type]}</i>${icon(type, color)}</span>`;
