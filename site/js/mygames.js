// His real games from chess.com or Lichess: get them, read them, and find his biggest mistakes in them.
// Only public games are read, and the username goes to that one site and nowhere else.
import { Chess } from '../vendor/chess.js';
import { explainMove, gradeMove, flip, TAG_INFO } from './why.js';
import * as BL from './blunders.js';

export const SITES = { chesscom: 'chess.com', lichess: 'Lichess' };
const QUICK = { movetime: 90, multipv: 1 }, PRE = { movetime: 600, multipv: 2 }, POST = { movetime: 600, multipv: 1 };
export const KEEP = 4; // the biggest ones from each game
export const HURRY = 5; // seconds
const RESULT = { '1-0': 'w', '0-1': 'b' };
export const cleanName = (s) => String(s || '').trim().replace(/\/+$/, '').replace(/^\S*\//, '').replace(/^@/, '');
const uciOf = (m) => m.from + m.to + (m.promotion || '');

// ---------- reading a game ----------
// Several games can be pasted at once: each one starts with its [Event ...] line.
export function split(text) { const t = String(text || '').replace(/\r/g, '').trim(); if (!t) return []; const parts = t.split(/\n(?=\[Event )/).map((x) => x.trim()).filter(Boolean); return parts.length ? parts : [t]; }
const clockOf = (s) => { const m = /%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(s || ''); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : null; };
// One game as text, turned into moves. Null when it is not a normal game of chess.
export function read(pgn) {
  const c = new Chess(); try { c.loadPgn(pgn); } catch { return null; } const h = c.getHeaders ? c.getHeaders() : c.header(), moves = c.history({ verbose: true }); if (moves.length < 2) return null;
  if (h.Variant && !/^(standard|chess|from position)$/i.test(h.Variant)) return null;
  const clocks = new Map((c.getComments?.() || []).map((x) => [x.fen, clockOf(x.comment)])), tc = /^(\d+)(?:\+(\d+))?$/.exec(h.TimeControl || ''), last = { w: tc ? +tc[1] : null, b: tc ? +tc[1] : null };
  const list = moves.map((m) => { const left = clocks.get(m.after) ?? null, was = last[m.color]; if (left != null) last[m.color] = left; return { u: uciOf(m), san: m.san, color: m.color, fen: m.before, after: m.after, sec: tc && left != null && was != null ? Math.max(0, Math.round((was - left + +(tc[2] || 0)) * 10) / 10) : null }; });
  return { white: h.White || '', black: h.Black || '', won: RESULT[h.Result] || (h.Result === '1/2-1/2' ? 'draw' : null), moves: list, whiteElo: +h.WhiteElo || null, blackElo: +h.BlackElo || null, link: h.Link || h.Site || '', date: h.UTCDate || h.Date || '' };
}
export const sideOf = (g, names) => { const n = names.filter(Boolean).map((x) => x.toLowerCase()); return n.includes(g.white.toLowerCase()) ? 'w' : n.includes(g.black.toLowerCase()) ? 'b' : null; };
// A short name for a game, the same every time, so a game is never checked twice by accident.
export function idOf(g) { let x = 5381; for (const ch of `${g.white}|${g.black}|${g.date}|${g.moves.map((m) => m.u).join('')}`) x = ((x * 33) ^ ch.charCodeAt(0)) >>> 0; return `mg${x.toString(36)}`; }
const card = (pgn, extra = {}) => { const g = read(pgn); return g ? { ...g, id: idOf(g), speed: '', at: null, ...extra } : null; };
export const fromText = (text) => split(text).map((p) => card(p)).filter(Boolean);
export const foeOf = (g, me) => ({ name: (me === 'w' ? g.black : g.white) || 'your opponent', elo: me === 'w' ? g.blackElo : g.whiteElo });
export const outcome = (g, me) => (g.won === 'draw' ? 'Draw' : !g.won ? 'Not finished' : g.won === me ? 'Won' : 'Lost');

// ---------- getting them ----------
const say = (code) => Object.assign(new Error(code), { code });
async function get(url, headers) { let r; try { r = await fetch(url, { headers, credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout?.(20000) }); } catch { throw say('net'); } if (r.status === 404) throw say('name'); if (!r.ok) throw say('busy'); return r; }
export async function recent(site, user, max = 12) {
  const name = cleanName(user), key = encodeURIComponent(name.toLowerCase()); if (!name) throw say('name');
  let out = [];
  if (site === 'lichess') out = (await (await get(`https://lichess.org/api/games/user/${key}?max=${max}&pgnInJson=true&clocks=true&perfType=bullet,blitz,rapid,classical,correspondence&finished=true`, { Accept: 'application/x-ndjson' })).text()).split('\n').filter(Boolean).map((l) => { const g = JSON.parse(l); return card(g.pgn, { speed: g.speed === 'correspondence' ? 'daily' : g.speed, at: g.lastMoveAt || g.createdAt }); });
  else {
    const months = ((await (await get(`https://api.chess.com/pub/player/${key}/games/archives`)).json()).archives || []).slice(-6).reverse();
    for (const url of months) { if (out.length >= max) break; if (!url.startsWith('https://api.chess.com/')) continue; const { games = [] } = await (await get(url)).json(); out.push(...games.filter((g) => g.rules === 'chess' && g.pgn).reverse().slice(0, max - out.length).map((g) => card(g.pgn, { speed: g.time_class, at: g.end_time * 1000 }))); }
  }
  return out.filter((g) => g && sideOf(g, [name])).map((g) => ({ ...g, me: sideOf(g, [name]) })).slice(0, max);
}

// ---------- finding the mistakes ----------
const over = (fen) => new Chess(fen).isGameOver();
// analyze(fen, {movetime, multipv}) is the engine. A quick look at every position, then a careful look at the moves that seem bad.
export async function scan(g, me, analyze, { live = () => true, progress = () => {}, now = Date.now() } = {}) {
  const mine = g.moves.map((m, i) => ({ ...m, i })).filter((m) => m.color === me), quick = new Map(), foe = foeOf(g, me).name;
  const line = async (fen, opts) => { const r = await analyze(fen, opts); return { all: r.lines || [], top: r.lines?.[0] || { pv: [], score: r.score } }; };
  const look = async (fen) => { if (!quick.has(fen)) quick.set(fen, over(fen) ? null : (await line(fen, QUICK)).top); return quick.get(fen); };
  const maybe = [];
  for (const [k, m] of mine.entries()) {
    if (!live()) return null; progress((k / mine.length) * 0.65); const a = await look(m.fen), b = await look(m.after); if (!a?.score || !b?.score || a.pv[0] === m.u) continue;
    const { grade, loss } = gradeMove(a.score, flip(b.score), false); if (loss >= 110 || grade === 'mistake' || grade === 'blunder') maybe.push({ m, loss });
  }
  const top = maybe.sort((x, y) => y.loss - x.loss).slice(0, KEEP * 2), found = [];
  for (const [k, { m }] of top.entries()) {
    if (!live()) return null; progress(0.65 + (k / top.length) * 0.35); const pre = await line(m.fen, PRE), post = await line(m.after, POST);
    let exp = null; try { exp = explainMove({ fen: m.fen, move: m.u, pre: pre.all, post: post.top.pv.length ? post.top : null }); } catch { /* skip it */ } if (!BL.isBlunder(exp)) continue;
    const why = BL.cause(m.fen, exp), deep = Math.max(Math.abs(post.top.score?.mate || 0), Math.abs(pre.top.score?.mate || 0)) > 3; if (!exp.tag && exp.loss < 250 && !why.solid) continue; // too fine a point to drill: nothing he can point at
    const b = BL.make({ exp, fen: m.fen, game: g.id, foe, at: now }); if (deep) b.size = Math.min(b.size, 350); // a long checkmate is hard to see: a lost piece comes first
    found.push({ ...b, kind: why.kind, no: Math.floor(m.i / 2) + 1, ply: m.i, sec: m.sec, grade: exp.grade });
  }
  progress(1); return found.sort((a, b) => b.size - a.size).slice(0, KEEP);
}

const KIND = { lost: 'lost material to his next moves', missed: 'missed a chance to win material' };
// What the mistakes have in common, in plain words. Most common first.
export function habits(found) {
  const n = {}; for (const b of found) { const t = TAG_INFO[b.tag]?.label || KIND[b.kind]; if (t) n[t] = (n[t] || 0) + 1; } const out = Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t, k]) => ({ text: t[0].toUpperCase() + t.slice(1), n: k }));
  const timed = found.filter((b) => b.sec != null), fast = timed.filter((b) => b.sec <= HURRY).length; return { list: out, timed: timed.length, fast };
}
