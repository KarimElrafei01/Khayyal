// Cairo street people: about 45 ordinary adults and teenagers, drawn as instanced skinned meshes (see people-render.js) and driven by a small behaviour model.
// makePeople(scene, opts) -> { group, colliders, update(dt, time, hero), stats, people, setSeats, setSpots, setObstacles, onReact }
import * as THREE from 'three';
import { MAIN, CROSS, ALLEY, PLAY, KERB, ground } from './plan.js';
import { loadCrowd, makeCrowdMeshes, setClip, playClip, newPerson } from './people-render.js';
import { makeLook, ARCH_COUNT } from './people-looks.js';
import { STAND_Z } from './people-clips.js';
const { sin, cos, atan2, hypot, min, max, abs, PI, sqrt } = Math, TAU = PI * 2, cl = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const wrap = a => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// the pavements people walk on. axis = the direction of travel; lat = the allowed range across it (metres, world coordinates); s = how far along
const LANES = [
  { id: 'mainW', axis: 'z', lat: [-8.85, -6.75], s: [-135, 135], w: 8 }, { id: 'mainE', axis: 'z', lat: [6.75, 8.85], s: [-135, 135], w: 7 },
  { id: 'crossS', axis: 'x', lat: [CROSS.z - CROSS.road - 2.6, CROSS.z - CROSS.road - .3], s: [-92, 92], w: 2.5 }, { id: 'crossN', axis: 'x', lat: [CROSS.z + CROSS.road + .3, CROSS.z + CROSS.road + 2.6], s: [-92, 92], w: 2.5 },
  { id: 'alley', axis: 'x', lat: [ALLEY.z0 + .9, ALLEY.z1 - .9], s: [ALLEY.x0 + 1.5, ALLEY.x1 - 4], w: 3.5 }];
const LW = LANES.reduce((a, l) => a + l.w, 0), R = .3;   // body radius for soft collisions
const OFFS = [.4, -.4, .8, -.8, 1.2, -1.2], _sph = new THREE.Sphere(), START = { x: -7.7, z: -4 };

export async function makePeople(scene, opts = {}) {
  const rnd = mulberry(opts.test ? 4242 : (Math.random() * 1e9) | 0), rg = (a, b) => a + (b - a) * rnd(), pick = a => a[Math.floor(rnd() * a.length)];
  const assets = await loadCrowd(), names = assets.names, list = [], softs = [], start = opts.start || START;
  // ---- who is out: 8 kinds of outfit, 45 people
  for (const [n, c] of Object.entries(ARCH_COUNT)) for (let i = 0; i < c; i++) { const ai = names.indexOf(n), look = makeLook(n, rnd), p = newPerson(assets, ai, look, { name: n, id: list.length }); list.push(p); softs.push({ x: 0, z: 0, r: R }); }
  // roles: sitters from men and old men, vendors from aproned men, talkers in pairs, the rest walk
  const idxOf = f => list.map((p, i) => f(p) ? i : -1).filter(i => i >= 0), shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  for (const p of list) { p.role = 'walk'; p.state = 'walk'; p.vt = rg(.8, 1.7) * (.35 + .65 * p.speed); p.curious = rnd() < .38; p.film = rnd() < .5; p.cool = 0; p.t = 0; p.tn = 0; p.hy = 0; p.hp = 0; p.v = 0; p.lat = 0; p.dir = 1; p.canCross = false; p.blob = 1.0; p.seat = null; p.rate = 1; p.bW = 0; p.vis = true; }
  const apronMen = idxOf(p => p.vendor); const vend = shuffle(apronMen).slice(0, 4);
  for (const i of vend) list[i].role = 'vendor';
  const sitters = shuffle(idxOf(p => (p.kin === 'man' || p.kin === 'old') && p.role === 'walk')).slice(0, 5); for (const i of sitters) list[i].role = 'sit';
  const talkers = shuffle(idxOf(p => p.role === 'walk' && p.kin !== 'teen')); const pairs = []; for (let k = 0; k < 3; k++) { const a = talkers[k * 2], b = talkers[k * 2 + 1]; list[a].role = list[b].role = 'talk'; list[a].mate = list[b]; list[b].mate = list[a]; list[a].lead = true; pairs.push([list[a], list[b]]); }
  const standers = shuffle(idxOf(p => p.role === 'walk')).slice(0, 3); for (const i of standers) list[i].role = 'stand';
  for (const i of shuffle(idxOf(p => p.role === 'walk')).slice(0, 5)) list[i].canCross = true;
  { const w = shuffle(idxOf(p => p.role === 'walk' && !p.canCross)).map(i => list[i]); for (let k = 0; k < 4 && w.length > 1; k++) { const a = w.shift(), j = w.findIndex(q => (q.kin === 'woman') === (a.kin === 'woman') || k > 2), b = w.splice(max(0, j), 1)[0]; b.buddy = a; a.follower = b; b.side = rnd() < .5 ? 1 : -1; a.vt = b.vt = min(a.vt, b.vt, 1.35); } }

  // ---- world knowledge handed in by the street module
  let seats = [], spots = [], boxes = [], grid = new Map(); const CELL = 6, key = (i, j) => i * 4096 + j;
  const buildGrid = () => { grid = new Map(); for (const b of boxes) { for (let i = Math.floor(b.x0 / CELL); i <= Math.floor(b.x1 / CELL); i++) for (let j = Math.floor(b.z0 / CELL); j <= Math.floor(b.z1 / CELL); j++) { const k = key(i + 100, j + 100); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(b); } } };
  const blocked = (x, z, m = .32) => { const a = grid.get(key(Math.floor(x / CELL) + 100, Math.floor(z / CELL) + 100)); if (!a) return false; for (const b of a) if (x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m) return true; return false; };
  const pushOut = p => { const a = grid.get(key(Math.floor(p.x / CELL) + 100, Math.floor(p.z / CELL) + 100)); if (!a) return; for (const b of a) { const m = .3; if (p.x > b.x0 - m && p.x < b.x1 + m && p.z > b.z0 - m && p.z < b.z1 + m) { const dl = p.x - (b.x0 - m), dr = b.x1 + m - p.x, dn = p.z - (b.z0 - m), df = b.z1 + m - p.z, mn = min(dl, dr, dn, df); if (mn === dl) p.x = b.x0 - m; else if (mn === dr) p.x = b.x1 + m; else if (mn === dn) p.z = b.z0 - m; else p.z = b.z1 + m; } } };
  const api = { group: null, colliders: [], stats: { count: list.length, drawn: 0, walking: 0, watching: 0, fleeing: 0 }, people: softs, onReact: null, setSeats(a) { seats = a || []; assignStatics(); }, setSpots(a) { spots = a || []; assignStatics(); }, setObstacles(a) { boxes = (a || []).filter(b => b.y0 < 1.9 && b.y1 > .2 && b.x1 > PLAY.x0 - 5 && b.x0 < PLAY.x1 + 5); buildGrid(); } };
  const react = (p, kind) => { if (api.onReact) api.onReact(p.x, p.z, kind); };
  const place = (p, x, z, yaw) => { p.x = x; p.z = z; p.yaw = yaw; p.y = ground(x, z); };

  // ---- placing walkers
  const laneAt = (l, s, lat) => l.axis === 'z' ? [lat, s] : [s, lat];
  const pickLane = () => { let r = rnd() * LW; for (const l of LANES) { r -= l.w; if (r <= 0) return l; } return LANES[0]; };
  const hidden = (x, z) => { if (!api.cam) return true; _sph.center.set(x, 1, z); _sph.radius = 1.6; return !api.cam.intersectsSphere(_sph); };
  const spawnWalker = (p, hx, hz, near) => { for (let tries = 0; tries < 12; tries++) { const l = pickLane(), d = rnd() < .5 ? 1 : -1, ctr = l.axis === 'z' ? hz : hx, lo = max(l.s[0], ctr - (near ? 60 : 110)), hi = min(l.s[1], ctr + (near ? 60 : 110)); if (hi - lo < 10) continue;
      const s = near ? rg(lo, hi) : (rnd() < .5 ? rg(max(lo, ctr - 110), max(lo, ctr - 70)) : rg(min(hi, ctr + 70), min(hi, ctr + 110))), lat = rg(l.lat[0], l.lat[1]), [x, z] = laneAt(l, s, lat);
      if (hypot(x - hx, z - hz) < (near ? 4 : 60) || blocked(x, z, .5)) continue; if (!near && api.cam && !hidden(x, z)) continue;
      let ok = true; for (const q of list) if (q !== p && q.vis && hypot(q.x - x, q.z - z) < 1.1) { ok = false; break; } if (!ok) continue;
      p.lane = l; p.dir = d; place(p, x, z, l.axis === 'z' ? (d > 0 ? 0 : PI) : (d > 0 ? PI / 2 : -PI / 2)); p.state = 'walk'; p.v = p.vt * .8; p.latT = lat; p.t = 0; p.stuck = 0; p.crossing = null; p.watchCool = 0; p.vis = true; p.own = (rnd() - .5) * .9; if (p.follower) beside(p.follower, p); return true; } return false; };
  // put the second of a couple next to the first
  const beside = (q, a) => { if (q.act || (q.state !== 'walk' && q.state !== 'return')) return; const l = a.lane, ax = l.axis === 'z', lat = ax ? a.x : a.z; let t = lat + q.side * .62; if (t < l.lat[0] || t > l.lat[1]) { q.side = -q.side; t = lat + q.side * .62; } const x = ax ? t : a.x, z = ax ? a.z : t; q.lane = l; q.dir = a.dir; place(q, x, z, a.yaw); q.state = 'walk'; q.v = a.v; q.latT = t; q.stuck = 0; q.vis = true; };

  // ---- static roles: vendors at shops, talkers in pairs, sitters on chairs, standers on the kerb
  const FACE = (x) => x < 0 ? PI / 2 : -PI / 2;
  const kindOf = k => /vend|shop|serve|stall|sell|counter/i.test(k || '') ? 'vendor' : /talk|chat|pair/i.test(k || '') ? 'talk' : /sit|seat/i.test(k || '') ? 'sit' : 'stand';
  const defSpot = (side, z) => ({ x: side * 8.35, z, yaw: FACE(side) });
  function assignStatics() {
    const sp = spots.filter(s => s && isFinite(s.x) && isFinite(s.z)), byKind = k => sp.filter(s => kindOf(s.kind) === k); let used = new Set();
    const take = (arr, fallback) => { const c = arr.filter(s => !used.has(s)); if (!c.length) return fallback ? fallback() : null; const s = c[Math.floor(rnd() * c.length)]; used.add(s); return s; };
    const vs = byKind('vendor'), ts = byKind('talk'), ss_ = byKind('stand'), near = a => a.filter(s => hypot(s.x - start.x, s.z - start.z) < 120);
    let zi = 0; const defaultZ = () => -50 + 25 * (zi++) + rg(-4, 4);
    for (const p of list) if (p.role === 'vendor') { const s = take(near(vs).length ? near(vs) : vs, () => defSpot(rnd() < .5 ? -1 : 1, defaultZ())); p.home = { x: s.x, z: s.z, yaw: s.yaw ?? FACE(s.x) }; p.hasSpot = !!s.kind; }
    for (const [a, b] of pairs) { const s = take(near(ts).length ? near(ts) : ts, () => defSpot(rnd() < .5 ? -1 : 1, defaultZ())), yaw = s.yaw ?? FACE(s.x), fx = sin(yaw), fz = cos(yaw); a.home = { x: s.x, z: s.z, yaw }; b.home = { x: s.x + fx * 1.0, z: s.z + fz * 1.0, yaw: yaw + PI }; }
    for (const p of list) if (p.role === 'stand') { const s = take(near(ss_).length ? near(ss_) : ss_, () => defSpot(rnd() < .5 ? -1 : 1, defaultZ())); p.home = { x: s.x, z: s.z, yaw: s.yaw ?? FACE(s.x) }; }
    const usedSeat = new Set(); for (const p of list) if (p.role === 'sit') { const c = seats.filter(s => !usedSeat.has(s) && hypot(s.x - start.x, s.z - start.z) < 130); if (c.length) { const s = c[Math.floor(rnd() * c.length)]; usedSeat.add(s); p.seat = s; p.home = { x: s.x, z: s.z, yaw: s.yaw || 0 }; } else { const d = defSpot(rnd() < .5 ? -1 : 1, defaultZ()); p.seat = null; p.home = d; } }
    for (const p of list) if (p.home && p.role !== 'walk') { p.state = p.role === 'sit' && p.seat ? 'sit' : p.role === 'vendor' ? 'vendor' : p.role === 'talk' ? 'talk' : 'stand'; p.t = 0; p.tn = rg(3, 7); place(p, p.home.x, p.home.z, p.home.yaw); if (p.state === 'sit') p.y = p.seat.y - .45; p.vis = true; p.v = 0; p.fleeT = 0;
      const c = p.state === 'sit' ? 'sit' : p.state === 'vendor' ? 'vendor' : p.state === 'talk' ? (p.lead ? 'talk' : 'idle') : (rnd() < .5 ? 'phone' : 'idle'); p.clip = null; playClip(assets, p, c, rnd(), 0); p.bW = 0; }
  }
  // initial placement
  for (const p of list) if (p.role === 'walk') { if (!spawnWalker(p, start.x, start.z, true)) place(p, rg(-8, 8), rg(-60, 60), 0); }
  for (const p of list) if (p.follower) beside(p.follower, p);
  assignStatics();
  for (const p of list) { if (!p.clip) { const c = p.role === 'walk' ? 'walkM' : 'idle'; playClip(assets, p, c, rnd(), 0); } }
  const crowd = makeCrowdMeshes(scene, assets, list); api.group = crowd.group; api.cam = crowd.camFr; api.crowd = crowd; api.assets = assets;

  // ---- per-frame behaviour
  let lastY = 0, fallMax = 0, landT = 0, tClock = 0;
  const heroNow = { x: start.x, z: start.z };
  const setPlay = (p, name, rate = 1, phase) => { if (p.clip !== name) playClip(assets, p, name, phase ?? (p.info && p.info.loop && assets.archs[p.arch].info[name].loop ? (p.fr / p.n) : rnd()), .25); p.rate = rate; };
  const advance = (p, dt) => { const c = p.info, k = dt * p.rate * c.n / c.dur; p.fr = c.loop ? (p.fr + k) % c.n : min(c.n - 1, p.fr + k);
    if (p.bW > 0) { p.bW = max(0, p.bW - dt / p.bFade); const o = p.bInfo || c; p.bFr = (p.bFr + dt * (p.bRate || 1) * (p.bN ? abs(p.bN) / (p.bDur || 1) : 0)); } };
  let wcName = 'idle', wcRate = 1; const walkClip = (p, v) => { const A = assets.archs[p.arch].info; let name; if (v > 2.6) name = 'jog'; else if (p.vt < 1.2 || v < 1.15) name = 'walkS'; else name = 'walkM'; wcName = name; wcRate = v / (A[name].v * p.sw); };
  const face = (p, yaw, dt, rate = 7) => { p.yaw += wrap(yaw - p.yaw) * min(1, dt * rate); };
  const low = (p, hero) => (hero.y ?? 0) - p.y < 1.8;   // overhead he is in nobody's way
  const gaze = (p, hero, dh, dt, range = 8) => { let ty = 0, tp = 0; const L = p.look;
    if (L) { const d = hypot(L.x - p.x, L.z - p.z); ty = cl(wrap(atan2(L.x - p.x, L.z - p.z) - p.yaw), -1.2, 1.2) * (p.kin === 'woman' ? .6 : 1); tp = -cl(atan2(L.y - (p.y + 1.6 * p.sh), max(d, .5)) - (p.lean || 0), -.35, p.kin === 'woman' ? .5 : .75); const k = min(1, dt * (p.lookK || 4)); p.hy += (ty - p.hy) * k; p.hp += (tp - p.hp) * k; return; }
    if (dh < range && p.state !== 'startle') { const b = atan2(hero.x - p.x, hero.z - p.z); ty = cl(wrap(b - p.yaw), -1.15, 1.15) * (p.kin === 'woman' ? .6 : 1) * ss(range, range * .55, dh); tp = -cl(atan2((hero.y ?? 0) + 1.5 - (p.y + 1.6 * p.sh), max(dh, .5)), -.45, .45) * ss(range, range * .55, dh); }
    if (p.clip === 'phone' && dh > 3) { ty *= .2; tp = 0; } const k = min(1, dt * 5); p.hy += (ty - p.hy) * k; p.hp += (tp - p.hp) * k; };
  const alongOf = (l, p) => l.axis === 'z' ? p.z : p.x, latOf = (l, p) => l.axis === 'z' ? p.x : p.z;

  function startle(p, hero, dh) { if (p.state === 'startle' || p.state === 'flee' || p.state === 'sit') return; p.prev = p.state; p.state = 'startle'; p.t = 0; p.hold = 0; playClip(assets, p, 'startle', 0, .2); p.rate = 1; p.rate = 1; p.v = 0; p.flee = p.role === 'walk' || p.role === 'talk' || p.role === 'stand' || dh < 3.2; p.cool = 6; face(p, atan2(hero.x - p.x, hero.z - p.z) + PI * 0, 1, 1); react(p, 'startle'); }

  api.update = function update(dt, time, hero) {
    dt = min(dt, .05); tClock += dt; const hx = hero.x, hz = hero.z, hs = hypot(hero.vx || 0, hero.vz || 0); heroNow.x = hx; heroNow.z = hz;
    // what the hero is doing: fighting, riding fast, or landing hard
    const vy = dt > 0 ? ((hero.y || 0) - lastY) / dt : 0; lastY = hero.y || 0; if (abs(vy) < 60) { if (vy < -6) fallMax = min(fallMax, vy); else if (vy > -1.5 && fallMax < -8) { landT = .7; fallMax = 0; } else if (vy > -1.5) fallMax = 0; } landT = max(0, landT - dt);
    const fight = !!hero.busy, fast = !!hero.riding && hs > 5.2, land = landT > 0, threat = fight || fast || land;
    let walking = 0, watching = 0, fleeing = 0;
    api.director?.begin(dt, hero);
    for (let i = 0; i < list.length; i++) { const p = list[i], s = softs[i]; const dx = hx - p.x, dz = hz - p.z, dh = hypot(dx, dz); p.cool = max(0, p.cool - dt); p.t += dt;
      // far away: recycle walkers that are out of sight, skip the rest of the work for the static ones
      if (p.role === 'walk' && p.state === 'walk' && dh > 125) { if (spawnWalker(p, hx, hz, false)) { advance(p, dt); continue; } }
      p.vis = dh < 170;
      const D = api.director;
      if (D) { D.person(p, dt, hero, dh); }
      else if (threat && dh < 7 && p.state !== 'sit') startle(p, hero, dh);
      else if (fight && dh > 8 && dh < 14 && p.curious && p.cool <= 0 && (p.state === 'walk' || p.state === 'stand' || p.state === 'talk') && p.state !== 'sit') { p.prev = p.state; p.state = p.film ? 'film' : 'watch'; p.t = 0; p.tn = rg(5, 9); p.cool = 14; react(p, p.film ? 'film' : 'watch'); }
      switch (p.state) {
        case 'act': { if (p.mode === 'flee') fleeing++; else watching++; D.act(p, dt, hero, dh); break; }
        case 'walk': case 'return': { walking++; stepWalk(p, dt, hero, dh, hs); break; }
        case 'startle': { p.t += 0; setPlay(p, 'startle', 1, 0); const d = p.vx || 0; p.x += 0; if (p.t > .5) { if (p.flee) { p.state = 'flee'; p.t = 0; p.fleeT = rg(2.6, 4); p.fyaw = atan2(p.x - hx, p.z - hz) + rg(-.5, .5); p.v = 0; } else if (p.t > 1.4) { p.state = p.prev === 'sit' ? 'sit' : (p.role === 'walk' ? 'walk' : p.role === 'vendor' ? 'vendor' : p.role === 'talk' ? 'talk' : 'stand'); p.t = 0; } } face(p, atan2(hx - p.x, hz - p.z), dt, 3); break; }
        case 'flee': { fleeing++; stepFlee(p, dt, hero, dh); break; }
        case 'watch': case 'film': { watching++; setPlay(p, p.state === 'film' ? 'film' : 'idle', 1); face(p, atan2(dx, dz), dt, 2.2); if (p.t > p.tn || dh < 6) { p.state = p.prev === 'talk' || p.prev === 'stand' ? p.prev : 'walk'; if (!p.lane || p.role === 'walk') p.state = p.role === 'walk' ? 'walk' : p.state; p.t = 0; } break; }
        case 'vendor': case 'talk': case 'stand': case 'sit': stepStatic(p, dt, dh, hero); break;
      }
      advance(p, dt); gaze(p, hero, dh, dt, p.state === 'sit' ? 6 : 8);
      // keep clear of the hero: never touched
      if (p.onSeat) { s.x = p.x; s.z = p.z; p.y += cl(p.seat.y - .45 - p.y, -dt, dt); continue; }
      if (dh < .85 && p.state !== 'sit' && low(p, hero)) { const k = (.85 - dh) / max(dh, .05); p.x -= dx * k; p.z -= dz * k; }
      if (boxes.length) pushOut(p);
      const gy = p.state === 'sit' || p.onSeat ? p.seat.y - .45 : ground(p.x, p.z), dy = gy - p.y; p.y += abs(dy) < .02 ? dy : Math.sign(dy) * min(abs(dy), dt * 2.5);
      s.x = p.x; s.z = p.z; }
    api.stats.walking = walking; api.stats.watching = watching; api.stats.fleeing = fleeing; api.stats.drawn = crowd.stats.drawn; crowd.stats.drawn = 0;
  };

  // ---- walking along a pavement lane, stepping around people, kerb furniture and the hero
  function stepWalk(p, dt, hero, dh, hs) {
    const l = p.lane; if (!l) return; const ax = l.axis === 'z', dir = p.dir; let along = alongOf(l, p), lat = latOf(l, p);
    if (p.state === 'return') { // walk back to the pavement after running away
      const tl = cl(lat, l.lat[0] + .1, l.lat[1] - .1), tx = ax ? tl : along, tz = ax ? along : tl, dd = hypot(tx - p.x, tz - p.z); if (dd < .25 || (lat >= l.lat[0] && lat <= l.lat[1])) { p.state = 'walk'; } else { const b = atan2(tx - p.x, tz - p.z); face(p, b, dt, 6); p.v += (min(1.5, p.vt) - p.v) * min(1, dt * 3); p.x += sin(p.yaw) * p.v * dt; p.z += cos(p.yaw) * p.v * dt; walkClip(p, p.v); setPlay(p, wcName, wcRate); return; } }
    // target speed: slow behind someone, stop for blockers, give the hero room
    let vt = p.vt, latPush = 0, blockedAhead = false, back = 0; const fx = ax ? 0 : dir, fz = ax ? dir : 0, mid = (l.lat[0] + l.lat[1]) / 2;
    const bud = p.buddy && p.buddy.state === 'walk' && !p.buddy.act && p.buddy.lane === l && abs(p.buddy.x - p.x) < 7 && abs(p.buddy.z - p.z) < 7 ? p.buddy : null, mate = bud || p.follower;
    let slow = null;
    for (let j = 0; j < list.length; j++) { const q = list[j]; if (q === p || q === mate || !q.vis) continue; const ox = q.x - p.x, oz = q.z - p.z; if (abs(ox) > 3 || abs(oz) > 3) continue; const fwd = ox * fx + oz * fz, side = ax ? ox : oz, d2 = ox * ox + oz * oz;
      if (d2 < 1.4) { const k = (1.2 - sqrt(d2)) / 1.2; latPush -= (side >= 0 ? 1 : -1) * k * 1.4 * (abs(side) < .05 ? (p.id > q.id ? 1 : -1) : 1); if (d2 < .36 && p.id > q.id && q.state === 'walk' && q.dir === dir) { vt = 0; back = .55; } }      // two on one spot part: one waits and drops behind
      if (fwd > 0 && fwd < 3.2 && abs(side) < .75 && (q.v || 0) < p.vt - .08 && (!slow || fwd < slow.f)) slow = { f: fwd, lat: ax ? q.x : q.z };      // someone slower in the way: step out early and pass
      if (fwd > 0 && fwd < 1.5 && abs(side) < .55) { const qv = q.v || 0; if (fwd < .9 && q.state !== 'walk') blockedAhead = true; vt = min(vt, max(0, qv * .95 + (fwd - .75) * .8)); latPush -= (side >= 0 ? 1 : -1) * .8; } }
    let want = mid + (ax ? -dir : dir) * .45 + (p.own || 0);        // people keep to their right, each in their own line
    if (slow) want = slow.lat + (slow.lat - l.lat[0] > l.lat[1] - slow.lat ? -.9 : .9);
    if (bud) { const along0 = alongOf(l, bud), lead = (along0 - along) * bud.dir; p.dir = bud.dir; want = latOf(l, bud) + p.side * .62; if (want < l.lat[0] || want > l.lat[1]) { p.side = -p.side; want = latOf(l, bud) + p.side * .62; } if (abs(lead) < 2) vt = min(vt + .35, cl(bud.v + lead * 1.1, 0, p.vt + .5)); else vt = lead > 0 ? p.vt + .5 : max(.3, bud.v - .5); }
    p.latT += cl(want - p.latT, -1, 1) * dt * (bud ? 1.6 : slow ? .9 : .25);
    // the hero is a bigger bubble that moves
    const hdx = hero.x - p.x, hdz = hero.z - p.z, hf = hdx * fx + hdz * fz, hsd = ax ? hdx : hdz;
    if (dh < 3.2 && low(p, hero)) { const k = ss(3.2, 1.0, dh); latPush -= (hsd >= 0 ? 1 : -1) * k * 2.2; if (hf > 0 && abs(hsd) < .9 && hf < 2.4) { vt = min(vt, max(0, (hf - 1.1) * .7)); } }
    // obstacles on the line ahead: look for a clear lateral offset
    if (boxes.length) { const ahead = 1.0 + p.v * .6, px = p.x + fx * ahead, pz = p.z + fz * ahead; if (blocked(px, pz)) { let best = 0; for (let oi = 0; oi < 6; oi++) { const o = OFFS[oi]; const qx = ax ? px + o : px, qz = ax ? pz : pz + o, lt = (ax ? qx : qz); if (lt < l.lat[0] || lt > l.lat[1]) continue; if (!blocked(qx, qz)) { best = o; break; } } if (best) latPush += best * 2.2; else { vt = 0; p.stuck += dt; } } else p.stuck = max(0, p.stuck - dt); }
    if (blockedAhead) p.stuck += dt * .5;
    p.v += (vt - p.v) * min(1, dt * (vt < p.v ? 5 : 1.6)); if (p.v < .02 && vt < .05) p.v = 0;
    // lateral drift: wander slowly inside the lane, push away from others
    p.latT += (latPush * 1.0) * dt * 1.2 + (rnd() - .5) * dt * .1; p.latT = cl(p.latT, l.lat[0], l.lat[1]); const dl = cl(p.latT - lat, -.9 * dt, .9 * dt) + cl(latPush, -1, 1) * dt * .5; lat = cl(lat + dl, l.lat[0] - .05, l.lat[1] + .05); along += dir * (p.v - back) * dt;
    if (p.stuck > 3.5) { p.dir = -p.dir; p.stuck = 0; }
    if (ax) { p.x = lat; p.z = along; } else { p.x = along; p.z = lat; }
    // maybe cross the street at the junction
    if (p.canCross && p.cool <= 0 && l.axis === 'z' && (abs(p.z - (CROSS.z - CROSS.road - 1.2)) < .5 && dir > 0 || abs(p.z - (CROSS.z + CROSS.road + 1.2)) < .5 && dir < 0) && abs(p.x) > 6.5 && rnd() < .5) { p.cool = 25; p.cross = { z: p.z, x1: -Math.sign(p.x) * rg(7, 8.4) }; p.state = 'cross'; }
    // reaching the end of the lane
    if (along < l.s[0] || along > l.s[1]) { if (!spawnWalker(p, hero.x, hero.z, false)) p.dir = -p.dir; return; }
    // face along the lane
    const wantYaw = ax ? (dir > 0 ? 0 : PI) : (dir > 0 ? PI / 2 : -PI / 2); const sway = cl(atan2(dl, max(.3, p.v * dt)), -.3, .3) * .0; face(p, wantYaw + sway, dt, 5);
    if (p.v < .12) { setPlay(p, p.curious && rnd() < 0 ? 'phone' : 'idle', 1); } else { walkClip(p, p.v); setPlay(p, wcName, wcRate); }
  }
  // crossing the road: a short straight line, then back onto the pavement of the other side
  const origWalk = stepWalk;
  function stepCross(p, dt, hero) { const c = p.cross, tx = c.x1, dx = tx - p.x, dir = Math.sign(dx) || 1; const v = 1.5; p.v += (v - p.v) * min(1, dt * 3); p.x += dir * min(abs(dx), p.v * dt); face(p, dir > 0 ? PI / 2 : -PI / 2, dt, 6); walkClip(p, p.v); setPlay(p, wcName, wcRate); if (abs(dx) < .2) { p.lane = LANES[p.x < 0 ? 0 : 1]; p.state = 'walk'; p.latT = cl(p.x, p.lane.lat[0], p.lane.lat[1]); p.dir = c.dirOut ?? p.dir; } }
  // ---- fleeing: run away from the hero, then come back
  function stepFlee(p, dt, hero, dh) {
    const ax = hero.x - p.x, az = hero.z - p.z, ang = atan2(-ax, -az) * 0 + atan2(p.x - hero.x, p.z - hero.z); p.fyaw = ang + wrap(p.fyaw - ang) * .7; face(p, p.fyaw, dt, 8);
    const vt = 4.2; p.v += (vt - p.v) * min(1, dt * 4); let nx = p.x + sin(p.yaw) * p.v * dt, nz = p.z + cos(p.yaw) * p.v * dt;
    if (boxes.length && blocked(nx, nz, .45)) { p.fyaw += (p.id % 2 ? 1 : -1) * dt * 3; nx = p.x + sin(p.yaw) * p.v * .3 * dt; nz = p.z + cos(p.yaw) * p.v * .3 * dt; }
    // stay inside the playable area and off the far buildings
    nx = cl(nx, PLAY.x0 + 2, PLAY.x1 - 2); nz = cl(nz, PLAY.z0 + 2, PLAY.z1 - 2); p.x = nx; p.z = nz;
    walkClip(p, p.v); setPlay(p, wcName, wcRate); p.fleeT -= dt;
    if (p.fleeT <= 0 && dh > 8 || p.fleeT < -5) { p.v = 1.2; p.state = p.role === 'walk' ? 'return' : 'return'; p.t = 0; if (p.role !== 'walk') p.state = 'home'; }
  }
  // ---- standing around, talking, serving, sitting
  function stepStatic(p, dt, dh, hero) {
    if (p.state === 'home') return;
    const h = p.home; if (!h) return; p.v = 0;
    if (p.state === 'sit') { p.x = h.x; p.z = h.z; face(p, h.yaw, dt, 10); setPlay(p, 'sit', 1); return; }
    if (p.state === 'vendor') { if (p.t > p.tn) { p.t = 0; p.tn = rg(4, 9); p.alt = !p.alt; } setPlay(p, p.alt ? 'idle' : 'vendor', 1); face(p, h.yaw, dt, 4); return; }
    if (p.state === 'talk') { if (p.t > p.tn) { p.t = 0; p.tn = rg(3, 6.5); if (p.lead) p.talking = !p.talking; } const talking = p.lead ? p.talking !== false : !(p.mate && p.mate.talking !== false); setPlay(p, talking ? 'talk' : 'idle', 1); face(p, h.yaw, dt, 4); return; }
    if (p.state === 'stand') { if (p.t > p.tn) { p.t = 0; p.tn = rg(5, 12); p.alt = rnd() < .5; } setPlay(p, p.alt ? 'phone' : 'idle', 1); face(p, h.yaw, dt, 4); }
  }
  // for web/mods/crowd.js: api.director = { begin(dt, hero), person(p, dt, hero, dh), act(p, dt, hero, dh) } takes over the reactions.
  // A person with state 'act' is moved only by the director; it hands them back by setting state (walk, stand, sit ...).
  api.director = null;
  // he travels fast: move a walker who is far behind to a pavement ahead of him, out of view or well into the haze
  const bring = (hx, hz, vx, vz) => { let p = null, far = 60; for (const q of list) if (q.role === 'walk' && q.state === 'walk' && !q.buddy) { const d = hypot(q.x - hx, q.z - hz); if (d > far && (d > 85 || hidden(q.x, q.z))) { far = d; p = q; } } if (!p) return false;
    const ux = vx / (hypot(vx, vz) || 1), uz = vz / (hypot(vx, vz) || 1);
    for (let t = 0; t < 8; t++) { const l = pickLane(), ax = l.axis === 'z', d = rg(28, 70), s0 = ax ? hz + uz * d : hx + ux * d, a0 = s0 + rg(-12, 12), lat = rg(l.lat[0], l.lat[1]), [x, z] = laneAt(l, a0, lat); if (a0 < l.s[0] || a0 > l.s[1]) continue; const h = hypot(x - hx, z - hz); if (h < 24 || h > 80 || blocked(x, z, .5) || (h < 55 && !hidden(x, z)) || list.some(q => q !== p && hypot(q.x - x, q.z - z) < 1.4)) continue;
      p.lane = l; p.dir = rnd() < .5 ? 1 : -1; place(p, x, z, ax ? (p.dir > 0 ? 0 : PI) : (p.dir > 0 ? PI / 2 : -PI / 2)); p.v = p.vt * .8; p.latT = lat; p.stuck = 0; p.own = (rnd() - .5) * .9; if (p.follower) beside(p.follower, p); return true; } return false; };
  api.kit = { list, bring, LANES, assets, blocked, ground, face, rnd, STAND_Z, play: setPlay, walk: (p, v, rate = 1) => { walkClip(p, v); setPlay(p, wcName, wcRate * rate); },
    replay: (p, name, phase = 0, fade = .25, rate = 1) => { p.clip = fade > 0 ? '' : null; if (fade > 0 && p.info) { p.bRow = p.row; p.bN = p.info.loop ? p.n : -p.n; p.bFr = p.fr; p.bW = 1; p.bRate = 0; p.bFade = fade; } setClip(assets, p, name, phase); p.rate = rate; if (!fade) p.bW = 0; } };
  // hook the extra states into the main switch
  const base = api.update; api.update = function (dt, time, hero) {
    // states that need a little more room than the switch above: cross and home
    for (const p of list) { if (p.state === 'cross') { stepCross(p, min(dt, .05), hero); p.state = p.state; } if (p.state === 'home') { const h = p.home, dd = hypot(h.x - p.x, h.z - p.z); if (dd < .2) { p.state = p.role === 'vendor' ? 'vendor' : p.role === 'talk' ? 'talk' : 'stand'; p.x = h.x; p.z = h.z; p.v = 0; } else { face(p, atan2(h.x - p.x, h.z - p.z), dt, 6); p.v += (1.3 - p.v) * min(1, dt * 3); p.x += sin(p.yaw) * p.v * dt; p.z += cos(p.yaw) * p.v * dt; walkClip(p, p.v); setPlay(p, wcName, wcRate); } } }
    base(dt, time, hero); };
  return api;
}
