// The 3D board. The game and the lessons still draw their flat board into the page; this reads that board and shows it as
// a real one, so no rule and no lesson had to change. Turn it off (or open it where 3D is missing) and the flat board is back.
// Nothing is drawn while nothing moves, so the phone stays cool and the engine keeps the processor.
const KEY = 'chess-board-view-2', FILES = 'abcdefgh';
const TYPES = { '♚': 'k', '♛': 'q', '♜': 'r', '♝': 'b', '♞': 'n', '♟': 'p' };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const can3d = (() => { try { const g = document.createElement('canvas').getContext('webgl2'); if (!g) return false; g.getExtension('WEBGL_lose_context')?.loseContext(); return true; } catch { return false; } })();
let wanted = false; try { wanted = localStorage.getItem(KEY) === '3d'; } catch { /* no storage: stay flat */ } // flat unless he asks for 3D (his word 12/28/2026)
let broken = false;
export const is3d = () => can3d && wanted && !broken;

let T = null, V = null, loading = null, host = null; // three.js, the view, and the board it is standing on
const listeners = new Set();
export const onChange = (f) => listeners.add(f);
const room = () => document.documentElement.classList.toggle('v3d', is3d()); room(); listeners.add(room); // the page gives a real board less height than a flat one
export function set3d(on) { wanted = on; try { localStorage.setItem(KEY, on ? '3d' : 'flat'); } catch { /* fine */ } const h = host; if (h) { leave(); attach(h.wrap, h.opts); } listeners.forEach((f) => f(is3d())); }

// ---------- what is on the flat board right now ----------
const num = (el, k) => Number(el.getAttribute(k));
export function read(wrap) {
  const s = { flip: false, men: {}, marks: {}, arrows: [], stars: [], labels: [], won: wrap.classList.contains('won'), mated: !!wrap.querySelector('.board.mated') };
  wrap.querySelectorAll('.board .sq').forEach((el, i) => {
    const sq = el.dataset.square || el.dataset.sq; if (i === 0) s.flip = sq === 'h1';
    const c = [...el.classList].filter((k) => k !== 'sq' && k !== 'light' && k !== 'dark'); if (c.length) s.marks[sq] = c;
    const p = el.querySelector('.piece'); if (p) s.men[sq] = (p.classList.contains('w') ? 'w' : 'b') + TYPES[p.textContent[0]];
  });
  for (const el of wrap.querySelectorAll('.sc-man:not(.gone)')) { const p = el.firstChild; s.men[el.dataset.sq] = (p.classList.contains('w') ? 'w' : 'b') + TYPES[p.textContent[0]]; }
  for (const g of wrap.querySelectorAll('.arrows g')) { const l = g.querySelector('line'), tip = g.querySelector('polygon')?.getAttribute('points').trim().split(/[\s,]+/).map(Number); if (l && tip) s.arrows.push([num(l, 'x1'), num(l, 'y1'), tip[0], tip[1], g.getAttribute('class') || '']); }
  for (const el of wrap.querySelectorAll('.sc-star:not(.got)')) s.stars.push(el.dataset.sq);
  for (const el of wrap.querySelectorAll('.sc-label')) s.labels.push([el.dataset.sq, el.textContent]);
  return s;
}

// ---------- standing the 3D board on a flat one ----------
export async function attach(wrap, opts = {}) {
  if (host && host.wrap !== wrap) leave(); host = { wrap, opts }; if (!is3d()) return;
  try { if (!V) { loading ||= import('../vendor/three/three.module.min.js').then((m) => { T = m; V = build(); }); await loading; } } catch (e) { console.warn('3D board is off:', e); broken = true; loading = null; listeners.forEach((f) => f(false)); return; }
  if (!host || host.wrap !== wrap || !is3d() || !wrap.isConnected) return;
  V.stand(wrap, opts);
}
export function leave() { V?.lift(); host = null; }
// The square a finger means. floor: the question is about squares, so look past any tall piece standing in front of one.
export const at = (wrap, e, floor) => (V && V.on(wrap) ? V.at(e, floor) : undefined); // undefined = no 3D board here, use the flat one
export const drag = (wrap, sq, e) => { if (V && V.on(wrap)) V.drag(sq, e); };
export const drop = () => V?.drop();
export const shake = (wrap, sq) => { if (V && V.on(wrap)) V.shake(sq); };
// A still picture of a position, for the lesson list. False when there is no 3D.
export async function still(canvas, fen, crop) { if (!is3d()) return false; try { if (!V) { loading ||= import('../vendor/three/three.module.min.js').then((m) => { T = m; V = build(); }); await loading; } V.still(canvas, fen, crop); return true; } catch { return false; } }

// ---------- the shapes ----------
function shapes() {
  const seg = 40, V2 = (x, y) => new T.Vector2(x, y);
  // Glue shapes into one. dark marks the parts that should look like a cut.
  const glue = (list) => {
    const parts = list.map(([g, tone = 1]) => { const n = g.index ? g.toNonIndexed() : g; return [n.attributes.position.array, n.attributes.normal.array, tone]; }), len = parts.reduce((s, p) => s + p[0].length, 0), pos = new Float32Array(len), nor = new Float32Array(len), col = new Float32Array(len); let o = 0;
    for (const [p, n, tone] of parts) { pos.set(p, o); nor.set(n, o); col.fill(tone, o, o + p.length); o += p.length; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeBoundingSphere(); return g;
  };
  // Turn a side view into a round piece. A point is [radius, height] or, for a smooth curve, [radius, height, pull radius, pull height].
  const turn = (pts) => { const p = new T.Path(); p.moveTo(...pts[0]); const out = [V2(...pts[0])]; for (const q of pts.slice(1)) { if (q.length === 2) out.push(V2(...q)); else { const a = out[out.length - 1]; for (let i = 1; i <= 9; i += 1) { const k = i / 9, m = 1 - k; out.push(V2(m * m * a.x + 2 * m * k * q[2] + k * k * q[0], m * m * a.y + 2 * m * k * q[3] + k * k * q[1])); } } } return new T.LatheGeometry(out, seg); };
  const ball = (r, y, x = 0, z = 0, sy = 1) => { const g = new T.SphereGeometry(r, 24, 16); g.scale(1, sy, 1); g.translate(x, y, z); return g; };
  // The foot every piece stands on, then the waist, up to a collar.
  const foot = (R, waist, top, collar) => [[0, 0], [R - 0.012, 0], [R, 0.014], [R, 0.062], [R - 0.012, 0.078], [R - 0.045, 0.084], [R - 0.038, 0.1], [R - 0.05, 0.128, R - 0.028, 0.116], [waist + 0.035, 0.2, R - 0.075, 0.165], [waist, top - 0.05, waist + 0.004, 0.27], [waist + 0.004, top - 0.02], [collar - 0.012, top - 0.012], [collar, top], [collar - 0.012, top + 0.014], [waist + 0.026, top + 0.03]];

  const p = glue([[turn([...foot(0.285, 0.092, 0.44, 0.165), [0.08, 0.5]])], [ball(0.142, 0.592)]]);

  const rook = [[turn([...foot(0.318, 0.148, 0.5, 0.215), [0.18, 0.555, 0.168, 0.53], [0.232, 0.6, 0.2, 0.585], [0.24, 0.615], [0.24, 0.69], [0.165, 0.69], [0.16, 0.655], [0, 0.655]])]];
  for (let i = 0; i < 6; i += 1) { const a = (i * Math.PI) / 3 + 0.16, b = a + Math.PI / 3 - 0.32, s = new T.Shape(); s.absarc(0, 0, 0.24, a, b, false); s.absarc(0, 0, 0.165, b, a, true); const g = new T.ExtrudeGeometry(s, { depth: 0.085, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2, curveSegments: 10 }); g.rotateX(-Math.PI / 2); g.translate(0, 0.688, 0); rook.push([g]); }

  const slit = new T.BoxGeometry(0.03, 0.17, 0.235); slit.rotateZ(-0.7); slit.translate(0.098, 0.9, 0);
  const b = glue([[turn([...foot(0.312, 0.1, 0.6, 0.188), [0.108, 0.655], [0.168, 0.775, 0.17, 0.69], [0.045, 1.005, 0.16, 0.9], [0, 1.02]])], [ball(0.052, 1.04)], [slit, 0.16]]); b.rotateY(-1.0);

  const queen = [[turn([...foot(0.338, 0.108, 0.76, 0.212), [0.12, 0.82], [0.225, 0.985, 0.13, 0.93], [0.232, 1.0], [0.205, 1.004], [0.17, 0.975, 0.185, 0.98], [0.1, 1.03, 0.15, 1.02], [0, 1.045]])], [ball(0.058, 1.085)]];
  for (let i = 0; i < 9; i += 1) { const a = (i * Math.PI * 2) / 9; queen.push([ball(0.04, 1.012, Math.cos(a) * 0.212, Math.sin(a) * 0.212, 1.15)]); }

  const c = new T.Shape(), w = 0.032, W = 0.058, L = 0.115; // the king's cross, a little wider at the ends
  c.moveTo(-W, -0.13); c.lineTo(W, -0.13); c.lineTo(w, -w); c.lineTo(L, -W); c.lineTo(L, W); c.lineTo(w, w); c.lineTo(W, L); c.lineTo(-W, L); c.lineTo(-w, w); c.lineTo(-L, W); c.lineTo(-L, -W); c.lineTo(-w, -w); c.lineTo(-W, -0.13);
  const cross = new T.ExtrudeGeometry(c, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2 }); cross.translate(0, 0.13, -0.0225); cross.scale(1.25, 1.3, 1.25); cross.rotateX(-0.5); cross.translate(0, 1.115, 0.02); // it leans back a little, so it reads as a cross from where he sits
  const k = glue([[turn([...foot(0.348, 0.118, 0.8, 0.222), [0.13, 0.86], [0.212, 1.03, 0.145, 0.96], [0.216, 1.048], [0.2, 1.06], [0.075, 1.115, 0.15, 1.108], [0.05, 1.13], [0, 1.135]])], [cross]]);

  // The horse: a neck and head pulled along a curve, then ears, mane, eyes, a mouth.
  const spine = [[-0.005, 0.15, 0.225, 0.2], [-0.025, 0.28, 0.2, 0.165], [-0.055, 0.42, 0.17, 0.135], [-0.055, 0.56, 0.148, 0.115], [-0.02, 0.69, 0.135, 0.105], [0.05, 0.785, 0.125, 0.1], [0.14, 0.79, 0.122, 0.097], [0.225, 0.725, 0.098, 0.082], [0.295, 0.64, 0.08, 0.07], [0.335, 0.585, 0.07, 0.062]];
  const path = new T.CatmullRomCurve3(spine.map(([x, y]) => new T.Vector3(x, y, 0))), wide = (i, u) => { const f = u * (spine.length - 1), a = Math.min(spine.length - 2, Math.floor(f)), q = f - a, e = q * q * (3 - 2 * q); return spine[a][i] + (spine[a + 1][i] - spine[a][i]) * e; };
  const N = 46, M = 26, pos = [], idx = [];
  for (let i = 0; i <= N + 4; i += 1) { const cap = i > N ? (i - N) / 4 : 0, u = Math.min(1, i / N), o = path.getPoint(u), t = path.getTangent(u), shrink = Math.sqrt(Math.max(0, 1 - cap * cap)), out = cap * 0.045; for (let j = 0; j < M; j += 1) { const a = (j / M) * Math.PI * 2, r = wide(2, u) * Math.cos(a) * shrink, z = wide(3, u) * Math.sin(a) * shrink; pos.push(o.x - t.y * r + t.x * out, o.y + t.x * r + t.y * out, z); } }
  for (let i = 0; i < N + 4; i += 1) for (let j = 0; j < M; j += 1) { const a = i * M + j, q = i * M + ((j + 1) % M), d = a + M, e = q + M; idx.push(a, q, d, q, e, d); }
  const neck = new T.BufferGeometry(); neck.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); neck.setIndex(idx); neck.computeVertexNormals();
  const horse = [[turn([[0, 0], [0.306, 0], [0.318, 0.014], [0.318, 0.062], [0.306, 0.078], [0.273, 0.084], [0.28, 0.1], [0.262, 0.135, 0.285, 0.12], [0.225, 0.17, 0.245, 0.155], [0, 0.19]])], [neck]];
  for (const z of [-1, 1]) {
    const ear = new T.ConeGeometry(0.036, 0.14, 12); ear.scale(1, 1, 0.75); ear.rotateZ(0.3); ear.rotateX(z * 0.16); ear.translate(-0.005, 0.935, z * 0.052); horse.push([ear]);
    const eye = ball(0.019, 0.805, 0.155, z * 0.092); horse.push([eye, 0.1]); const nose = ball(0.012, 0.64, 0.325, z * 0.058); horse.push([nose, 0.12]);
    const jaw = new T.SphereGeometry(0.082, 18, 14); jaw.scale(1, 1.05, 0.45); jaw.translate(0.115, 0.735, z * 0.062); horse.push([jaw]);
  }
  const mouth = new T.BoxGeometry(0.1, 0.012, 0.16); mouth.rotateZ(-0.86); mouth.translate(0.287, 0.592, 0); horse.push([mouth, 0.14]);
  for (let i = 0; i < 9; i += 1) { const u = 0.13 + i * 0.058, o = path.getPoint(u), t = path.getTangent(u), r = wide(2, u), g = new T.SphereGeometry(0.052, 14, 10); g.scale(0.85, 1.05, 0.62); g.translate(o.x - t.y * r * 0.96, o.y + t.x * r * 0.96, 0); horse.push([g, 0.9]); }
  // A little stouter than life, so they fill their squares on a phone.
  const all = { p, r: glue(rook), b, q: glue(queen), k, n: glue(horse) }; for (const [key, g] of Object.entries(all)) { const f = key === 'n' ? 1.2 : key === 'p' ? 1.24 : 1.18; g.scale(f, key === 'n' ? 1.1 : 1.04, f); } return all;
}
const TALL = { p: 0.74, r: 0.78, b: 1.03, n: 1.0, q: 1.14, k: 1.37 }, WIDE = { p: 0.31, r: 0.35, b: 0.33, n: 0.35, q: 0.37, k: 0.38 };

// ---------- the wood ----------
function rng(seed) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function grain(g, x, y, w, h, base, line, r, across) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = base; g.fillRect(x, y, w, h);
  const long = across ? w : h, wide = across ? h : w, bend = (r() - 0.5) * wide * 0.3;
  for (let i = 0; i < 34; i += 1) { const o = (i / 33) * wide * 1.2 - wide * 0.1 + (r() - 0.5) * 6; g.globalAlpha = 0.05 + r() * r() * 0.3; g.strokeStyle = line; g.lineWidth = 0.6 + r() * 2.6; g.beginPath(); for (let k = 0; k <= 6; k += 1) { const s = (k / 6) * long, d = o + Math.sin(k / 2 + i * 0.09) * bend * 0.4 + (r() - 0.5) * 2; const px = across ? x + s : x + d, py = across ? y + d : y + s; if (k) g.lineTo(px, py); else g.moveTo(px, py); } g.stroke(); }
  g.globalAlpha = 0.07 * r(); g.fillStyle = r() > 0.5 ? '#ffffff' : '#1a0c04'; g.fillRect(x, y, w, h); g.restore();
}

// ---------- the view ----------
function build() {
  const canvas = document.createElement('canvas'); canvas.className = 'board3d'; canvas.setAttribute('aria-hidden', 'true');
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  gl.outputColorSpace = T.SRGBColorSpace; gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1.02; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.setClearColor(0x000000, 0);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(19, 1, 1, 90), table = new T.Group(); scene.add(table);
  // Reflections: a small bright room with three lamps, made here.
  { const room = new T.Scene(), box = (w, h, d, x, y, z, c, k) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); room.add(m); }; box(20, 12, 20, 0, 2, 0, '#8d8a86', 0.42); box(6, 0.1, 4, -4, 7.6, 2, '#fff4e2', 9); box(3, 0.1, 5, 5, 7.6, -3, '#e8f0ff', 6); box(0.1, 3, 6, -9.6, 3, -2, '#ffffff', 3.2); box(7, 2.4, 0.1, 2, 3.4, -9.6, '#ffffff', 2.4); const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(room, 0.035).texture; pm.dispose(); }
  scene.environmentIntensity = 0.8;
  const sun = new T.DirectionalLight('#fff4e4', 2.3); sun.position.set(-5.4, 10, 4.2); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -6.2, right: 6.2, top: 6.2, bottom: -6.2, near: 2, far: 22 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.018; sun.shadow.radius = 4; scene.add(sun);
  const fill = new T.DirectionalLight('#dfe8ff', 0.5); fill.position.set(5, 5, 9); scene.add(fill);

  const shape = shapes(), aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
  const skin = { w: new T.MeshPhysicalMaterial({ color: '#efdfc0', envMapIntensity: 0.7, roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.28, vertexColors: true }), b: new T.MeshPhysicalMaterial({ color: '#352a26', envMapIntensity: 1.5, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.22, vertexColors: true }) };
  const paper = (size) => { const c = document.createElement('canvas'); c.width = c.height = size; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; return [c.getContext('2d'), t]; };

  // The board: a dark frame with a rounded edge, and the squares laid on top.
  { const r = rng(64), [g, tex] = paper(1536), s = 192; for (let y = 0; y < 8; y += 1) for (let x = 0; x < 8; x += 1) { const light = (x + y) % 2 === 0; grain(g, x * s, y * s, s, s, light ? ['#d9c09a', '#d4b98f', '#dec7a3'][Math.floor(r() * 3)] : ['#7b5238', '#745035', '#83593d'][Math.floor(r() * 3)], light ? '#97714a' : '#3d2417', r, !light); }
    g.globalAlpha = 0.5; g.strokeStyle = '#2c170b'; g.lineWidth = 1.5; for (let i = 0; i <= 8; i += 1) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, 1536); g.moveTo(0, i * s); g.lineTo(1536, i * s); g.stroke(); }
    const top = new T.Mesh(new T.PlaneGeometry(8, 8), new T.MeshPhysicalMaterial({ map: tex, roughness: 0.46, clearcoat: 0.3, clearcoatRoughness: 0.32 })); top.rotation.x = -Math.PI / 2; top.receiveShadow = true; table.add(top);
    const e = 4.17, q = 0.16, f = new T.Shape(); f.moveTo(-e + q, -e); f.lineTo(e - q, -e); f.quadraticCurveTo(e, -e, e, -e + q); f.lineTo(e, e - q); f.quadraticCurveTo(e, e, e - q, e); f.lineTo(-e + q, e); f.quadraticCurveTo(-e, e, -e, e - q); f.lineTo(-e, -e + q); f.quadraticCurveTo(-e, -e, -e + q, -e);
    const slab = new T.Mesh(new T.ExtrudeGeometry(f, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 4 }), new T.MeshPhysicalMaterial({ color: '#432818', roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.25 })); slab.rotation.x = -Math.PI / 2; slab.position.y = -0.362; slab.receiveShadow = true; table.add(slab); }

  // Letters and numbers, painted for the side he sits on. Marks (picked, last move, where it can go) are painted on their own sheet.
  const sheet = (y, size) => { const [g, tex] = paper(size), m = new T.Mesh(new T.PlaneGeometry(8, 8), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = y * 1000; table.add(m); return { g, tex, size, m }; };
  const names = sheet(0.002, 1024), marks = sheet(0.004, 1024);
  function paintNames() { const { g, tex } = names, s = 128; g.clearRect(0, 0, 1024, 1024); g.font = '700 25px system-ui, -apple-system, "Segoe UI", sans-serif'; for (let i = 0; i < 8; i += 1) { const ink = (light) => (light ? 'rgba(70,38,16,0.85)' : 'rgba(246,224,190,0.85)'), put = (t, x, y, light) => { g.save(); if (flip) { g.translate(1024 - x, 1024 - y); g.rotate(Math.PI); } else g.translate(x, y); g.fillStyle = ink(light); g.textAlign = 'center'; g.fillText(t, 0, 0); g.restore(); }; put(FILES[flip ? 7 - i : i], i * s + s - 15, 1024 - 9, i % 2 === 1); put(String(flip ? i + 1 : 8 - i), 14, i * s + 29, i % 2 === 0); } tex.needsUpdate = true; }
  const PAINT = { last: 'rgba(255,208,74,0.42)', sel: 'rgba(255,200,48,0.78)', yes: 'rgba(52,178,104,0.74)', no: 'rgba(222,62,54,0.72)' };
  function paintMarks(all) {
    const { g, tex } = marks, s = 128; g.clearRect(0, 0, 1024, 1024);
    for (const [sq, cls] of Object.entries(all)) {
      const x = FILES.indexOf(sq[0]) * s, y = (8 - sq[1]) * s, cx = x + s / 2, cy = y + s / 2; for (const k of ['last', 'yes', 'no', 'sel']) if (cls.includes(k)) { g.fillStyle = PAINT[k]; g.fillRect(x, y, s, s); }
      if (cls.includes('check')) { const r = g.createRadialGradient(cx, cy, 8, cx, cy, 92); r.addColorStop(0, 'rgba(255,30,24,0.95)'); r.addColorStop(0.55, 'rgba(228,24,20,0.72)'); r.addColorStop(1, 'rgba(190,10,10,0.12)'); g.fillStyle = r; g.fillRect(x, y, s, s); }
      if (cls.includes('target')) { g.beginPath(); g.arc(cx, cy, 21, 0, 7); g.fillStyle = 'rgba(24,120,72,0.92)'; g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,0.75)'; g.stroke(); }
      if (cls.includes('capture')) { g.beginPath(); g.arc(cx, cy, 52, 0, 7); g.lineWidth = 13; g.strokeStyle = 'rgba(24,120,72,0.95)'; g.stroke(); g.beginPath(); g.arc(cx, cy, 60, 0, 7); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,0.7)'; g.stroke(); }
      if (cls.includes('over')) { g.lineWidth = 9; g.strokeStyle = '#ffffff'; g.strokeRect(x + 5, y + 5, s - 10, s - 10); }
    }
    tex.needsUpdate = true;
  }

  // ----- pieces -----
  let flip = false, men = [], wrap = null, opts = {}, seen = '', raf = 0, held = null, watcher = null, sizer = null, state = null; const going = [], gems = new T.Group(), signs = new T.Group(), rays = new T.Group(); table.add(gems, signs, rays);
  const spot = (sq) => [FILES.indexOf(sq[0]) - 3.5, 4.5 - sq[1]], now = () => performance.now(), ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
  const face = (m) => { m.o.rotation.y = (flip ? Math.PI : 0) + (m.key[1] === 'n' ? Math.PI + 0.62 : 0); };
  function man(sq, key) { const o = new T.Group(), mesh = new T.Mesh(shape[key[1]], skin[key[0]]); mesh.castShadow = mesh.receiveShadow = true; o.add(mesh); const m = { sq, key, o, mesh, a: null, up: 0, fall: 0 }; const [x, z] = spot(sq); o.position.set(x, 0, z); face(m); table.add(o); men.push(m); return m; }
  const dump = (m) => { table.remove(m.o); men = men.filter((k) => k !== m); };
  // Send a piece to a square. A knight jumps, the others glide.
  function send(m, sq, ms) { const [x, z] = spot(sq), p = m.o.position, far = Math.hypot(x - p.x, z - p.z); m.sq = sq; if (far < 0.01 && !m.a) return; if (calm || !ms) { p.set(x, m.up, z); m.a = null; return; } m.a = { x0: p.x, y0: p.y, z0: p.z, x, z, t: now(), ms: Math.min(ms + far * 26, 560), hop: m.key[1] === 'n' ? 0.75 : 0.1 }; }
  const become = (m, key) => { m.key = key; m.mesh.geometry = shape[key[1]]; m.mesh.material = skin[key[0]]; face(m); m.pop = now(); };

  function sync(jump = false) {
    if (!wrap) return; state = read(wrap); const key = JSON.stringify(state); if (key === seen && !jump) return; seen = key;
    if (state.flip !== flip || jump) { flip = state.flip; table.rotation.y = flip ? Math.PI : 0; paintNames(); men.forEach(face); jump = true; }
    const want = new Map(Object.entries(state.men)), loose = []; for (const m of men) if (want.get(m.sq) === m.key) want.delete(m.sq); else loose.push(m);
    const fresh = jump || want.size > 3, last = (m) => state.marks[m.sq]?.includes('last'), pull = (i) => loose.splice(i, 1)[0]; let arrive = 0;
    for (const [sq, k] of want) {
      const near = loose.map((m, i) => [m.key === k ? (last(m) ? 0 : 10) + Math.hypot(...spot(m.sq).map((v, j) => v - spot(sq)[j])) : 999, i]).sort((a, b) => a[0] - b[0])[0]; if (near && near[0] < 999) { const m = pull(near[1]); send(m, sq, fresh ? 0 : 210); arrive = 260; continue; }
      const same = loose.findIndex((m) => m.sq === sq && m.key[0] === k[0]); if (same >= 0) { become(pull(same), k); continue; } // the pawn that is already there turns into a queen
      const pawn = fresh ? -1 : loose.findIndex((m) => m.key === `${k[0]}p` && Math.abs(m.sq.charCodeAt(0) - sq.charCodeAt(0)) < 2 && Math.abs(m.sq[1] - sq[1]) === 1); if (pawn >= 0) { const m = pull(pawn); send(m, sq, 210); m.then = k; arrive = 260; continue; }
      const m = man(sq, k); if (!fresh && !calm) m.pop = now();
    }
    for (const m of loose) { if (fresh || calm) dump(m); else { men = men.filter((q) => q !== m); going.push({ m, t: now() + (arrive ? 130 : 0) }); } }
    for (const m of men) { const up = state.marks[m.sq]?.includes('sel') && !state.stars.length ? 0.13 : 0; if (up !== m.up) { m.up = up; if (!m.a && held?.m !== m) m.o.position.y = up; } }
    // Checkmate: the king goes down.
    const down = state.mated || state.won; for (const m of men) { const lies = down && m.key[1] === 'k' && state.marks[m.sq]?.includes('check'); if (lies && !m.lies) { m.lies = now() + (jump ? 0 : 420); const by = (n) => { const q = String.fromCharCode(m.sq.charCodeAt(0) + n * (flip ? -1 : 1)) + m.sq[1]; return /^[a-h]/.test(q) && !men.some((x) => x.sq === q); }; m.way = by(1) || !by(-1) ? 1 : -1; } else if (!lies && m.lies) { m.lies = 0; m.fall = 0; m.mesh.rotation.z = 0; m.mesh.position.set(0, 0, 0); } }
    paintMarks(state.marks); drawArrows(state.arrows); drawGems(state.stars); drawSigns(state.labels); ask();
  }

  // ----- arrows, stars, words -----
  const tint = (cls) => (/bad/.test(cls) ? '#e0483d' : /good/.test(cls) ? '#22a45f' : /next/.test(cls) ? '#c3cee2' : '#2f86ea'), wipe = (g) => { while (g.children.length) { const o = g.children[0]; g.remove(o); o.geometry?.dispose(); o.material?.map?.dispose?.(); o.material?.dispose(); } };
  function drawArrows(list) {
    wipe(rays); for (const [x1, y1, x2, y2, cls] of list) {
      const s = flip ? -1 : 1, ax = (x1 - 4) * s, az = (y1 - 4) * s, bx = (x2 - 4) * s, bz = (y2 - 4) * s, len = Math.hypot(bx - ax, bz - az), f = new T.Shape(), w = 0.085, h = 0.23, n = len - 0.42; if (len < 0.2) continue;
      f.moveTo(0, -w); f.lineTo(n, -w); f.lineTo(n, -h); f.lineTo(len, 0); f.lineTo(n, h); f.lineTo(n, w); f.lineTo(0, w); f.absarc(0, 0, w, Math.PI / 2, -Math.PI / 2, false);
      // Once on the board, and once faint over the pieces, so a piece never hides where it points.
      for (const [y, o, test] of [[0.012, 0.95, true], [0.013, 0.42, false]]) { const m = new T.Mesh(new T.ShapeGeometry(f), new T.MeshBasicMaterial({ color: tint(cls), transparent: true, opacity: o, depthTest: test, depthWrite: false, toneMapped: false, side: T.DoubleSide })); m.rotation.set(-Math.PI / 2, 0, Math.atan2(-(bz - az), bx - ax)); m.position.set(ax, y, az); m.renderOrder = test ? 6 : 20; rays.add(m); }
    }
  }
  const starShape = (() => { const s = new T.Shape(); for (let i = 0; i < 10; i += 1) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.125 : 0.27; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const g = new T.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 3 }); g.translate(0, 0, -0.03); return g; })(), gold = new T.MeshPhysicalMaterial({ color: '#ffc02e', metalness: 0.35, roughness: 0.25, emissive: '#c07400', emissiveIntensity: 0.55 });
  function drawGems(list) { for (const g of [...gems.children]) if (!list.includes(g.userData.sq) && !g.userData.out) { if (calm) gems.remove(g); else g.userData.out = now(); } for (const sq of list) if (!gems.children.some((g) => g.userData.sq === sq && !g.userData.out)) { const m = new T.Mesh(starShape, gold), [x, z] = spot(sq); m.castShadow = true; m.userData = { sq, n: x * 1.7 + z }; m.rotation.order = 'YXZ'; m.rotation.set(-0.95, flip ? Math.PI : 0, 0); m.position.set(x, 0.3, z); gems.add(m); } for (const g of gems.children) if (!g.userData.out) { const on = men.some((m) => m.sq === g.userData.sq); g.scale.setScalar(on ? 0.7 : 1.12); g.position.y = on ? 1.3 : 0.3; } }
  function drawSigns(list) { const k = JSON.stringify(list); if (signs.userData.k === k) return; signs.userData.k = k; wipe(signs); for (const [sq, text] of list) { const c = document.createElement('canvas'), g = c.getContext('2d'), font = '800 64px system-ui, -apple-system, "Segoe UI", sans-serif'; g.font = font; const w = Math.max(96, g.measureText(text).width + 52); c.width = w; c.height = 96; g.font = font; g.fillStyle = '#10182a'; g.beginPath(); g.roundRect(3, 3, w - 6, 90, 45); g.fill(); g.lineWidth = 6; g.strokeStyle = '#ffd36a'; g.stroke(); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, 51); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true, toneMapped: false })), [x, z] = spot(sq), on = state.men[sq], n = flip ? -1 : 1; s.scale.set((0.46 * w) / 96, 0.46, 1); if (on) s.position.set(x + 0.28 * n, 0.1, z + 0.36 * n); else s.position.set(x, 0.1, z); s.renderOrder = 30; signs.add(s); } }

  // ----- drawing, only when something moves -----
  function ask() { if (!raf && wrap) raf = requestAnimationFrame(draw); }
  function move(t) {
    let busy = false;
    for (const m of men) {
      if (held?.m === m) continue; const a = m.a, p = m.o.position;
      if (a) { const k = Math.min(1, (t - a.t) / a.ms), e = ease(Math.max(0, k)); p.set(a.x0 + (a.x - a.x0) * e, a.y0 + (m.up - a.y0) * e + Math.sin(Math.PI * e) * a.hop, a.z0 + (a.z - a.z0) * e); if (k >= 1) { m.a = null; p.set(a.x, m.up, a.z); if (m.then) { become(m, m.then); m.then = null; } } busy = true; }
      if (m.pop) { const k = Math.min(1, (t - m.pop) / 260); m.mesh.scale.setScalar(calm ? 1 : k < 1 ? 0.55 + 0.45 * (1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2) : 1); if (k >= 1) m.pop = 0; busy = true; }
      if (m.shake) { const k = (t - m.shake) / 380; m.mesh.position.x = k >= 1 || calm ? 0 : Math.sin(k * 22) * 0.09 * (1 - k); if (k >= 1) m.shake = 0; busy = true; }
      if (m.lies) { const k = calm ? 1 : Math.min(1, Math.max(0, (t - m.lies) / 620)), e = k * k; if (k !== m.fall) { m.fall = k; m.mesh.rotation.z = -1.42 * e * m.way; m.mesh.position.set(-0.3 * e * m.way, 0.33 * e, 0.12 * e); } if (k < 1) busy = true; }
    }
    for (const g of [...going]) { const k = (t - g.t) / 260, o = g.m.o; if (k < 0) { busy = true; continue; } if (k >= 1) { table.remove(o); going.splice(going.indexOf(g), 1); } else { o.scale.setScalar(1 - k * k); o.position.y = -0.1 * k; } busy = true; }
    for (const g of [...gems.children]) { if (!calm) { g.rotation.y = (flip ? Math.PI : 0) + Math.sin(t * 0.0022 + g.userData.n) * 0.5; g.rotation.z = Math.sin(t * 0.0016 + g.userData.n) * 0.12; } const out = g.userData.out; if (out) { const k = (t - out) / 380; g.position.y = 0.5 + k * 1.1; g.scale.setScalar(Math.max(0.01, 1.25 - k * 1.2)); if (k >= 1) gems.remove(g); busy = true; } else if (!calm) busy = true; }
    return busy;
  }
  function draw(t) { raf = 0; if (!wrap || !wrap.isConnected) return; const busy = move(performance.now()); void t; gl.render(scene, camera); if (busy) ask(); }

  // ----- where the camera sits: as close as it can and still show the whole board -----
  const PITCH = 1.03;
  function aim(aspect, pts, tilt = PITCH) {
    let lo = 5, hi = 80; const p = new T.Vector3(), look = new T.Vector3(0, 0, 0); let mid = 0;
    for (let i = 0; i < 24; i += 1) {
      const d = (lo + hi) / 2; camera.aspect = aspect; camera.updateProjectionMatrix(); camera.position.set(0, Math.sin(tilt) * d, Math.cos(tilt) * d); camera.lookAt(look); camera.updateMatrixWorld(); let x = 0, a = 9, b = -9; for (const q of pts) { p.set(...q).project(camera); x = Math.max(x, Math.abs(p.x)); a = Math.min(a, p.y); b = Math.max(b, p.y); }
      if (x < 0.992 && b - a < 1.984) { hi = d; } else lo = d; mid = (a + b) / 2;
    }
    camera.projectionMatrix.elements[9] += mid; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  const ALL = [[-4.23, -0.36, 4.23], [4.23, -0.36, 4.23], [-4.23, 0, 4.23], [-4.23, 0, -4.23], [4.23, 0, -4.23], [0, 1.4, -3.5], [-3.6, 0.8, -3.5]];
  function size() { if (!wrap) return; const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; gl.setPixelRatio(Math.min(3, devicePixelRatio || 1)); gl.setSize(w, h, false); aim(w / h, ALL); ask(); }

  // ----- fingers -----
  const caster = new T.Raycaster(), ndc = new T.Vector2(), flat = new T.Plane(new T.Vector3(0, 1, 0), 0), hit = new T.Vector3();
  function ray(e) { const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); caster.setFromCamera(ndc, camera); if (!caster.ray.intersectPlane(flat, hit)) return null; const s = flip ? -1 : 1; return [hit.x * s, hit.z * s]; }
  // The piece his finger is most squarely on, by its body and not only its foot, or the square when he means the square.
  function touch(e) {
    const g = ray(e); if (!g) return null; const x = Math.floor(g[0] + 4), y = Math.floor(g[1] + 4), under = x < 0 || y < 0 || x > 7 || y > 7 ? null : FILES[x] + (8 - y); let body = null, best = 1e9; const o = caster.ray.origin, d = caster.ray.direction, s = flip ? -1 : 1;
    for (const m of men) { const [mx, mz] = spot(m.sq).map((v) => v * s), tall = TALL[m.key[1]]; for (let k = 0; k < 1; k += 0.09) { const px = mx - o.x, py = tall * k + m.up - o.y, pz = mz - o.z, along = px * d.x + py * d.y + pz * d.z, off = Math.sqrt(Math.max(0, px * px + py * py + pz * pz - along * along)) / (WIDE[m.key[1]] * (k > 0.5 ? 0.7 : 1)); if (off < 1 && off < best) { best = off; body = m.sq; } } }
    if (!body || body === under) return under; const can = (q) => q && state?.marks[q]?.some((c) => c === 'target' || c === 'capture'); if (can(under) && !can(body)) return under; if (can(body)) return body; if (state?.marks[body]?.includes('sel') || state?.stars.includes(under)) return under || body; return body;
  }
  function take(sq, e) { const m = held?.m || men.find((q) => q.sq === sq); if (!m) return; held = { m }; m.a = null; const g = ray(e); if (g) { const n = flip ? -1 : 1, keep = (v, a, b) => Math.min(b, Math.max(a, v)); m.o.position.set(keep(g[0], -3.9, 3.9), 0.6, n * keep(n * g[1] - (e.pointerType === 'touch' ? 0.7 : 0.3), -2.95, 3.9)); } ask(); } // above the finger, and never off the top
  function letGo() { if (!held) return; const m = held.m; held = null; seen = ''; const go = () => { sync(); if (!m.a) send(m, m.sq, 160); ask(); }; queueMicrotask(go); }

  // On the Play board a tap or a drag becomes the same taps the flat board gets.
  let down = null; const cell = (sq) => wrap?.querySelector(`[data-square="${sq}"]`);
  canvas.addEventListener('pointerdown', (e) => { if (!opts.tap || down) return; const sq = touch(e); if (!sq) return; try { canvas.setPointerCapture(e.pointerId); } catch { /* fine */ } down = { id: e.pointerId, sq, x: e.clientX, y: e.clientY, drag: false }; });
  canvas.addEventListener('pointermove', (e) => {
    if (!down || down.id !== e.pointerId) return; if (!down.drag) { if (down.no || Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8) return; if (!cell(down.sq)?.classList.contains('sel')) opts.tap(down.sq); sync(); if (!cell(down.sq)?.classList.contains('sel')) { down.no = true; return; } down.drag = true; }
    take(down.sq, e); const g = ray(e), x = g && Math.floor(g[0] + 4), y = g && Math.floor(g[1] + 4), over = g && x >= 0 && y >= 0 && x < 8 && y < 8 ? FILES[x] + (8 - y) : null; if (over !== down.over) { down.over = over; paintMarks(over && over !== down.sq ? { ...state.marks, [over]: [...(state.marks[over] || []), 'over'] } : state.marks); }
  });
  const end = (e, off) => { if (!down || down.id !== e.pointerId) return; const d = down; down = null; if (d.drag) { if (!off && d.over && d.over !== d.sq) opts.tap(d.over); letGo(); paintMarks(read(wrap).marks); return; } if (!off && !d.no) opts.tap(d.sq); };
  canvas.addEventListener('pointerup', (e) => end(e, false)); canvas.addEventListener('pointercancel', (e) => end(e, true));
  // A phone can take the 3D away while the app is in the background. Go flat, and come back when it is offered again.
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); const h = host; api.lift(); V = null; loading = null; if (h) { host = h; setTimeout(() => { if (host === h) attach(h.wrap, h.opts); }, 400); } });

  const api = {
    on: (w) => wrap === w, at: (e, floor) => { const g = ray(e); if (!g) return null; if (held || floor) { const x = Math.floor(g[0] + 4), y = Math.floor(g[1] + 4); return x < 0 || y < 0 || x > 7 || y > 7 ? null : FILES[x] + (8 - y); } return touch(e); }, drag: take, drop: letGo, shake(sq) { const m = men.find((q) => q.sq === sq); if (m) { m.shake = now(); ask(); } },
    stand(w, o) {
      if (wrap === w) return; api.lift(); wrap = w; opts = o; for (const m of [...men]) dump(m); going.splice(0).forEach((g) => table.remove(g.m.o)); for (const g of [...gems.children]) gems.remove(g); wrap.append(canvas); size(); seen = ''; sync(true); if (raf) { cancelAnimationFrame(raf); raf = 0; } draw(); wrap.classList.add('is3d');
      watcher = new MutationObserver(() => sync()); watcher.observe(wrap, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-sq'] }); sizer = new ResizeObserver(() => size()); sizer.observe(wrap);
    },
    lift() { if (!wrap) return; watcher?.disconnect(); sizer?.disconnect(); wrap.classList.remove('is3d'); canvas.remove(); wrap = null; held = null; down = null; if (raf) cancelAnimationFrame(raf); raf = 0; },
    // A still for the lesson list: set the position up, draw it once, copy it out, and put everything back.
    still(out, fen, crop) {
      const keep = men, was = flip; for (const m of keep) table.remove(m.o); const parts = [gems, signs, rays, marks.m, names.m], vis = parts.map((p) => p.visible); parts.forEach((p) => { p.visible = false; }); men = []; flip = false; table.rotation.y = 0;
      fen.split(' ')[0].split('/').forEach((row, y) => { let x = 0; for (const c of row) { if (/\d/.test(c)) { x += Number(c); continue; } man(FILES[x] + (8 - y), (c === c.toLowerCase() ? 'b' : 'w') + c.toLowerCase()); x += 1; } });
      const [x0, y0, x1, y1] = crop, s = gl.getSize(new T.Vector2()), pr = gl.getPixelRatio(); gl.setPixelRatio(1); gl.setSize(out.width, out.height, false); aim(out.width / out.height, [[x0 - 4, 0, y0 - 4], [x1 - 4, 0, y0 - 4], [x0 - 4, 0, y1 - 4], [x1 - 4, 0, y1 - 4], [(x0 + x1) / 2 - 4, 1, y0 - 3.5]].map(([x, y, z]) => [x - (x0 + x1 - 8) / 2, y, z - (y0 + y1 - 8) / 2]), 0.82); table.position.set(-(x0 + x1 - 8) / 2, 0, -(y0 + y1 - 8) / 2);
      gl.render(scene, camera); const g = out.getContext('2d'); g.clearRect(0, 0, out.width, out.height); g.drawImage(canvas, 0, 0, out.width, out.height);
      table.position.set(0, 0, 0); for (const m of men) table.remove(m.o); men = keep; for (const m of men) table.add(m.o); flip = was; table.rotation.y = flip ? Math.PI : 0; parts.forEach((p, i) => { p.visible = vis[i]; }); gl.setPixelRatio(pr); gl.setSize(s.x, s.y, false); if (wrap) { size(); if (raf) { cancelAnimationFrame(raf); raf = 0; } draw(); }
    },
    get state() { return { men: men.map((m) => [m.sq, m.key]), busy: !!raf, calls: gl.info.render.calls, triangles: gl.info.render.triangles }; }, screen(sq, up = 0.1) { const [x, z] = spot(sq), v = new T.Vector3(x, up, z); table.updateMatrixWorld(); table.localToWorld(v).project(camera); const r = canvas.getBoundingClientRect(); return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height]; },
  };
  return api;
}
export const peek = () => V; // for the checks
