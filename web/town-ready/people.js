// Cairo street people: about ninety adults and teenagers around him, drawn as instanced skinned meshes (see people-render.js).
// They walk the network of people-nav.js, sit and serve at the street module's seats and spots, and are taken round again as somebody else once he has left them behind and cannot see them.
// makePeople(scene, opts) -> { group, colliders, update(dt, time, hero), stats, people, setSeats, setSpots, setObstacles, onReact }
import * as THREE from 'three';
import { PLAY, MAWQAF, inMawqaf, ground, surface, zoneAt, inNewCairo } from './plan.js';
import { makeWear } from './people-wear.js';
import './mawqaf-clips.js';
import { makeHands, HOLD } from './mawqaf-hands.js';
import { MQ_LIVE } from './mawqaf-shared.js';
import { loadCrowd, makeCrowdMeshes, setClip, playClip, newPerson } from './people-render.js';
import { makeLook, ARCH_COUNT, YTOP, BARE, BARE_SHARE } from './people-looks.js';
import { STAND_Z } from './people-clips.js';
import { edges, samples, CELL as SCELL, cellKey, nearestEdge, crossClear } from './people-nav.js';
import { LIVE } from './cars-net.js';
const { sin, cos, atan2, hypot, min, max, abs, PI, sqrt, floor } = Math, TAU = PI * 2, cl = (x, a, b) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const wrap = a => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const OFFS = [.4, -.4, .8, -.8, 1.2, -1.2], _sph = new THREE.Sphere();
const COUNT = 92;
// who is out where: weights per outfit. downtown in office shirts and jackets, couples and families by the river,
// galabeyas and abayas in the old market, galabeyas and tees among the brick houses
const NAMES = Object.keys(ARCH_COUNT);       // man_shirt tee polo jacket sweater gala gala2 | woman abaya dress older tunic | teen
const DRESS = { downtown: [6, 2, 4, 6, 3, .4, .4, 1, 3, 1, 5, .8], nile: [3, 4, 3, 2, 1, .3, .3, 1, 4, 1, 5, 3], old: [2, 1, 2, 1, 2, 5, 4, 5, 4, 4, 1, 1.5], brick: [3, 4, 2, 1, 1, 5, 4, 4, 3, 2, 1, .3],
  // New Cairo: smart casual and business, modern hijab; nobody in a galabeya or an abaya. youth: the friends who meet at the petrol station
  newcairo: [3, 4, 3, 4, 2, 0, 0, 0, 1, 0, 8, 0, 1.5, 1.5, 1.5, 1.5], youth: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 3, 3, 3] };
const HIJABS = [0x111114, 0x5b6470, 0x6b2f45, 0x9a9a9e, 0x1f2a44, 0x4d5d45, 0xefe9dd];
const YOUNG = ['youth_hoodie', 'youth_girl', 'youth_tee', 'youth_girl2'], atStation = (x, z) => x > 328 && x < 372 && z > -24 && z < 52;
const isWoman = n => n.startsWith('woman') || n.includes('girl');
const isPost = s => STATION.test(s.kind || '') && atStation(s.x, s.z);      // somebody is always there
const PAIRS = { downtown: .1, nile: .5, old: .16, brick: .1, newcairo: .3 };
const zoneFor = (x, z) => inNewCairo(x, z) ? 'newcairo' : zoneAt(x, z);
const CAR_SPOT = /^(pump|wash|washqueue|park|drivethru|vacuum)$/, STATION = /^(attendant|barista|hang|lean|queue)$/;   // cars.js fills the first; the second are always manned
// uniforms: [archetypes, top, bottom, cap]
const UNIFORM = { attendant: [['man_polo'], 0xb3231b, 0x15161a, 1], barista: [['man_tee', 'woman_tunic'], 0x17181a, 0x17181a, 1], guard: [['man_shirt'], 0x1b2440, 0x101115, 1] };     // how often a walker has somebody with him
const MAX = { sit: 16, vendor: 10, stand: 14, talk: 12 };
// Al Maw2af has people of its own (a local quota: the rest of the city keeps its numbers). Its spots are kinds 'mq-*', its seats the ones inside it.
const MQN = 42, MQ_SIT = 6, MQ_IN = 90, MQ_OUT = 108;
const MQ_DRESS = [6, 4, 3, 2, 1.5, 3, 3, 2.5, 2, 2, 2, 2], MQ_MEN = { 'mq-caller': ['man_tee', 'man_shirt', 'man_polo', 'man_gala2'], 'mq-driver': ['man_shirt', 'man_polo', 'man_sweater', 'man_gala2', 'man_jacket'], 'mq-tea-vendor': ['man_gala2', 'man_polo'], 'mq-kiosk-vendor': ['man_shirt', 'man_sweater'], 'mq-tyre-vendor': ['man_tee', 'man_gala2'] };
const FOOD_VENDOR = /^(hommos|corn|potato)-vendor/;

export async function makePeople(scene, opts = {}) {
  const rnd = mulberry(opts.test ? 4242 : (Math.random() * 1e9) | 0), rg = (a, b) => a + (b - a) * rnd(), pick = a => a[floor(rnd() * a.length)];
  const assets = await loadCrowd(), names = assets.names, list = [], softs = [], start = opts.start || { x: -7.7, z: -4 };
  const archOf = NAMES.map(n => names.indexOf(n)), total = Object.values(ARCH_COUNT).reduce((a, b) => a + b, 0);
  for (const [n, c] of Object.entries(ARCH_COUNT)) for (let i = 0, k = Math.round(c * COUNT / total); i < k; i++) { const look = makeLook(n, rnd), p = newPerson(assets, names.indexOf(n), look, { name: n, id: list.length }); list.push(p); softs.push({ x: 0, z: 0, r: .3 }); }
  for (const p of list) Object.assign(p, { role: 'walk', state: 'walk', vt: 1, curious: rnd() < .38, film: rnd() < .5, cool: 0, t: 0, tn: 0, hy: 0, hp: 0, v: 0, dir: 1, off: 0, blob: 1, seat: null, spot: null, rate: 1, bW: 0, vis: true, onSeat: false, mate: null, follower: null, buddy: null, side: 1, lead: false, e: null, wait: null, waitT: 0, stuck: 0, acc: 0, since: 0, was: { x: 0, z: 0 }, home: { x: 0, z: 0, yaw: 0 }, onRoad: false });
  const locals = []; { const r2 = mulberry(opts.test ? 977 : (Math.random() * 1e9) | 0); for (let i = 0; i < MQN; i++) { const n = NAMES[floor(r2() * 12)], p = newPerson(assets, names.indexOf(n), makeLook(n, r2), { name: n, id: list.length }); Object.assign(p, { local: true, role: 'walk', state: 'walk', vt: 1, curious: r2() < .38, film: r2() < .5, cool: 0, t: 0, tn: 0, hy: 0, hp: 0, v: 0, dir: 1, off: 0, blob: 1, seat: null, spot: null, rate: 1, bW: 0, vis: false, onSeat: false, mate: null, follower: null, buddy: null, side: 1, lead: false, e: null, wait: null, waitT: 0, stuck: 0, acc: 0, since: 0, was: { x: 0, z: 0 }, home: { x: 0, z: 0, yaw: 0 }, onRoad: false }); list.push(p); locals.push(p); softs.push({ x: 0, z: 0, r: .3 }); } }
  const crowd = makeCrowdMeshes(scene, assets, list, { lodDist: 14, farDist: 125 });
  const hands = makeHands(crowd.group, assets, list), wear = makeWear(crowd.group, assets, list);
  let mqSpots = [], mqSeats = [], mustSpots = [], wallSeats = [], mqOn = false; const mqEdges = edges.filter(e => e.kind === 'mq');

  // ---- what the street module hands us
  let seats = [], spots = [], boxes = [], grid = new Map(), seatCells = new Map(), spotCells = new Map(); const CELL = 6, key = (i, j) => i * 4096 + j;
  const bucket = (a, size) => { const m = new Map(); for (const s of a) { const k = cellKey(floor(s.x / size), floor(s.z / size)); let l = m.get(k); if (!l) m.set(k, l = []); l.push(s); } return m; };
  const buildGrid = () => { grid = new Map(); for (const b of boxes) for (let i = floor(b.x0 / CELL); i <= floor(b.x1 / CELL); i++) for (let j = floor(b.z0 / CELL); j <= floor(b.z1 / CELL); j++) { const k = key(i + 100, j + 100); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(b); } };
  const cellAt = (x, z) => grid.get(key(floor(x / CELL) + 100, floor(z / CELL) + 100));
  const blocked = (x, z, m = .32) => { const a = cellAt(x, z); if (!a) return false; for (let i = 0; i < a.length; i++) { const b = a[i]; if (x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m) return true; } return false; };
  const pushOut = p => { for (let it = 0; it < 2; it++) { const a = cellAt(p.x, p.z); if (!a) return; let hit = false; for (let i = 0; i < a.length; i++) { const b = a[i], m = .24; if (p.x > b.x0 - m && p.x < b.x1 + m && p.z > b.z0 - m && p.z < b.z1 + m) { const dl = p.x - (b.x0 - m), dr = b.x1 + m - p.x, dn = p.z - (b.z0 - m), df = b.z1 + m - p.z, mn = min(dl, dr, dn, df); if (mn === dl) p.x = b.x0 - m; else if (mn === dr) p.x = b.x1 + m; else if (mn === dn) p.z = b.z0 - m; else p.z = b.z1 + m; hit = true; } } if (!hit) return; } };

  const api = { group: crowd.group, colliders: [], stats: { count: list.length - MQN, station: 0, drawn: 0, walking: 0, watching: 0, fleeing: 0, static: 0, recycled: 0, popIn: 0, popOut: 0 }, people: softs, onReact: null,
    setSeats(a) { seats = a || []; mqSeats = seats.filter(s => inMawqaf(s.x, s.z)); seatCells = bucket(seats.filter(s => !inMawqaf(s.x, s.z)), SCELL); wallSeats = seats.filter(s => s.bench && atStation(s.x, s.z)).filter((s, i) => i % 2 === 0).slice(0, 5); populate(); },
    setSpots(a) { spots = a || []; LIVE.stand?.(spots); mqSpots = spots.filter(s => s.kind?.startsWith('mq-')); const rest = spots.filter(s => !s.kind?.startsWith('mq-')); const free = rest.filter(s => !CAR_SPOT.test(s.kind || '')); const seq = {}; for (const s of free) if ((s.kind === 'hang' || s.kind === 'lean') && atStation(s.x, s.z)) { const g = s.kind === 'hang' ? s.g || 0 : 4; s.g = g; s.i = seq[g] = (seq[g] ?? -1) + 1; } mustSpots = free.filter(s => s.must || FOOD_VENDOR.test(s.kind || '') || isPost(s)); spotCells = bucket(free, SCELL); populate(); },
    setObstacles(a) { boxes = (a || []).filter(b => b.y0 < 1.9 && b.y1 > .2); buildGrid(); populate(); } };
  const react = (p, kind) => { if (api.onReact) api.onReact(p.x, p.z, kind); };
  const place = (p, x, z, yaw) => { p.x = x; p.z = z; p.yaw = yaw; p.y = ground(x, z); };
  const inView = (x, z, r = 1.8) => { if (!crowd.stats.rendered) return false; _sph.center.set(x, 1, z); _sph.radius = r + hypot(x - hero.x, z - hero.z) * .16; return crowd.camFr.intersectsSphere(_sph); };

  const setPlay = (p, name, rate = 1, phase) => { if (p.clip !== name) playClip(assets, p, name, phase ?? (p.info && p.info.loop && assets.archs[p.arch].info[name].loop ? (p.fr / p.n) : rnd()), .25); p.rate = rate; };
  const advance = (p, dt) => { const c = p.info, k = dt * p.rate * c.n / c.dur; p.fr = c.loop ? (p.fr + k) % c.n : min(c.n - 1, p.fr + k); if (p.bW > 0) { p.bW = max(0, p.bW - dt / p.bFade); p.bFr += dt * (p.bRate || 1) * (p.bN ? abs(p.bN) / (p.bDur || 1) : 0); } };
  let wcName = 'idle', wcRate = 1; const walkClip = (p, v) => { const A = assets.archs[p.arch].info, name = v > 2.6 ? 'jog' : p.vt < 1.2 || v < 1.15 ? 'walkS' : 'walkM'; wcName = name; wcRate = v / (A[name].v * p.sw); };
  const face = (p, yaw, dt, rate = 7) => { p.yaw += wrap(yaw - p.yaw) * min(1, dt * rate); };

  // ---------- who and where
  const count = { sit: 0, vendor: 0, stand: 0, talk: 0 };
  // a girl or a woman goes without a headscarf as often as is usual where she is
  const uncover = (name, zone) => isWoman(name) && !BARE.includes(name) && rnd() < (BARE_SHARE[zone] ?? .07) ? pick(BARE) : name;
  const dress = (p, zone, woman, name) => { const W = DRESS[zone]; let t = 0; const ok = i => (woman === undefined || isWoman(NAMES[i]) === woman); for (let i = 0; i < NAMES.length; i++) if (ok(i)) t += W[i] || 0; let r = rnd() * t, k = 0; for (let i = 0; i < NAMES.length; i++) if (ok(i)) { if (!W[i]) continue; k = i; r -= W[i]; if (r <= 0) break; }
    if (name) k = NAMES.indexOf(name);
    k = NAMES.indexOf(uncover(NAMES[k], zone));
    const modern = zone === 'newcairo' || zone === 'youth', look = makeLook(NAMES[k], rnd, modern); crowd.move(p, archOf[k]); Object.assign(p, { name: NAMES[k], st: look.st, sh: look.sh, sw: look.sw, kin: look.kin, vendor: look.vendor, speed: look.speed, wide: look.wide }); p.vt = rg(.85, 1.6) * (.35 + .65 * p.speed); p.clip = null; p.bW = 0;
    const w = isWoman(NAMES[k]); p.modern = modern; p.station = null;
    p.face = modern ? (rnd() < .22 ? 1 : 0) | (!w && rnd() < (zone === 'youth' ? .4 : .08) && NAMES[k] !== 'youth_tee' ? 2 : 0) : 0; if (BARE.includes(NAMES[k]) && NAMES[k] !== 'girl_curly' && !p.face && rnd() < .28) p.face = 4; p.bag = modern && w && rnd() < .55; p.cup = modern && rnd() < .2; };
  // somebody in his place at the station or a gate: the uniform, and what he does there
  const post = (p, s) => { const u = UNIFORM[s.kind]; if (u) { const name = uncover(pick(u[0]), 'newcairo'), k = NAMES.indexOf(name), c = new THREE.Color(); dress(p, 'newcairo', isWoman(name)); crowd.move(p, archOf[k]); const look = makeLook(name, rnd, true); Object.assign(p, { name, st: look.st, sh: look.sh, sw: look.sw, kin: look.kin, speed: look.speed, wide: look.wide });
      c.set(u[1]); p.st.set([c.r, c.g, c.b], 0); c.set(u[2]); if (name !== 'woman_tunic') p.st.set([c.r, c.g, c.b], 4); else p.st.set([c.r, c.g, c.b], 8); p.face = u[3] && !isWoman(name) ? 2 : 0; p.bag = p.cup = false; }
    else if (s.i !== undefined) {   // one of the friends: his place in the circle decides body and colour, so no two match
      const k = (s.g || 0) + s.i, name = YOUNG[k % 4]; dress(p, 'youth', undefined, name); const c = new THREE.Color(YTOP[((s.g || 0) * 4 + s.i * 2) % YTOP.length]); p.st.set([c.r, c.g, c.b], 0); if (name.includes('girl')) { c.set(HIJABS[((s.g || 0) * 2 + s.i) % HIJABS.length]); p.st.set([c.r, c.g, c.b], 8); }
      p.face = (k % 5 === 3 ? 1 : 0) | (!name.includes('girl') && name !== 'youth_tee' && s.i % 3 !== 1 ? 2 : 0); p.bag = false; p.cup = s.i % 3 === 1 || k % 7 === 5; p.doing = null; p.t = 0; p.tn = 0; if (k % 4 === 2) p.holds = HOLD.pack; }
    else dress(p, atStation(s.x, s.z) ? 'youth' : zoneFor(s.x, s.z));
    p.station = s.kind; };
  const manned = s => { const vend = /vend|shop|serve|stall|sell|counter|waiter|barista|vacuum/i.test(s.kind || ''); return [vend ? 'vendor' : 'customer', vend ? 'vendor' : 'stand', vend ? 'vendor' : s.kind === 'lean' ? 'leanb' : 'idle']; };
  const forget = p => { p.hold = null; p.holds = null; p.shot = 0; if (p.role !== 'walk' && !p.local) { count[p.role === 'customer' ? 'stand' : p.role]--; } if (p.seat) { p.seat.taken = false; p.seat = null; } if (p.spot) { p.spot.taken = false; p.spot = null; } if (p.mate) { p.mate.mate = null; p.mate = null; } if (p.follower) { p.follower.buddy = null; p.follower = null; } if (p.buddy) { p.buddy.follower = null; p.buddy = null; } p.role = 'walk'; p.onSeat = false; p.wait = null; p.look = null; p.lean = 0; p.stuck = 0; p.v = 0; p.lead = false; if (p.c) { p.c.what = null; p.c.glance = 0; p.c.at = null; } };
  // may a person appear at (x, z)? never close in front of the camera
  const hero = { x: start.x, z: start.z, vx: 0, vz: 0 }; let first = true;
  const okAt = (x, z) => { const d = hypot(x - hero.x, z - hero.z); if (first) return d < 100 && d > 3.5; if (d < 30 || d > 118) return false; return (d > 80 && !(inView(x, z) && d < 80)) || !inView(x, z, 2.5); };
  const clearOfPeople = (x, z, p, r = 1) => { for (let i = 0; i < list.length; i++) { const q = list[i]; if (q !== p && q.placed && abs(q.x - x) < r && abs(q.z - z) < r) return false; } return true; };
  // a random point on the network near (cx, cz), more likely where the street is busier
  const sample = (cx, cz, span) => { for (let k = 0; k < 24; k++) { const a = samples.get(cellKey(floor((cx + rg(-span, span)) / SCELL), floor((cz + rg(-span, span)) / SCELL))); if (!a) continue; const s = pick(a); if (rnd() * 3.4 > s.e.w) continue; if (okAt(s.x, s.z) && !blocked(s.x, s.z, .3)) return s; } return null; };
  const freeItem = (cells, cx, cz, span, test) => { const i0 = floor((cx - span) / SCELL), i1 = floor((cx + span) / SCELL), j0 = floor((cz - span) / SCELL), j1 = floor((cz + span) / SCELL); let best = null, n = 0; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const a = cells.get(cellKey(i, j)); if (!a) continue; for (let k = 0; k < a.length; k++) { const s = a[k]; if (!s.taken && test(s) && rnd() * ++n < 1) best = s; } } return best; };
  const walkAt = (p, s, dir) => { const e = s.e; p.role = 'walk'; p.state = 'walk'; p.e = e; p.dir = dir; p.off = offFor(p, e); const ux = e.ux * dir, uz = e.uz * dir; let x = s.x - uz * p.off, z = s.z + ux * p.off; if (blocked(x, z, .26)) { x = s.x; z = s.z; } place(p, x, z, atan2(ux, uz)); p.v = p.vt * .9; setPlay(p, 'walkM', 1, rnd()); p.bW = 0; };
  // the line a walker keeps: to the right, each in his own place; in the three-wheeler lanes hard against a wall
  const offFor = (p, e) => e.kind === 'tlane' ? max(e.hw - .25, 2.12) : e.kind === 'cross' ? rg(.1, .7) : rg(.12, max(.15, e.hw * .85));
  const stay = (p, role, x, z, yaw, state, clip) => { p.role = role; p.state = state; p.home.x = x; p.home.z = z; p.home.yaw = yaw; p.e = null; place(p, x, z, yaw); p.v = 0; p.t = 0; p.tn = rg(3, 8); setPlay(p, clip, 1, rnd()); p.bW = 0; if (!p.local) count[role === 'customer' ? 'stand' : role]++; };

  // put p somewhere new: a chair, a counter, a talking pair, or walking
  const respawn = p => {
    const sp = hypot(hero.vx, hero.vz), quick = !first && sp > 8, lead = quick ? 92 : 0;       // travelling fast: fill the far end of where he is heading, before he gets there
    const fx = first ? hero.x : hero.x + (quick ? hero.vx / sp * lead : hero.vx * 3), fz = first ? hero.z : hero.z + (quick ? hero.vz / sp * lead : hero.vz * 3), span = first ? 70 : quick ? 40 : 80, r = rnd();
    const near = s => okAt(s.x, s.z) && abs(s.x - fx) < span && abs(s.z - fz) < span;
    if (count.sit < MAX.sit && r < .5) { const s = freeItem(seatCells, fx, fz, span, s => near(s) && clearOfPeople(s.x, s.z, p, .35)); if (s) { p.placed = false; forget(p); const z = atStation(s.x, s.z) && rnd() < .7 ? 'youth' : zoneFor(s.x, s.z); dress(p, z, z === 'youth' ? undefined : rnd() < (z === 'newcairo' ? .5 : z === 'nile' || z === 'downtown' ? .3 : .06)); s.taken = true; p.seat = s; const tea = p.modern && rnd() < .55; p.cup = tea; p.bag = false; stay(p, 'sit', s.x, s.z, s.yaw || 0, 'sit', 'sit'); if (tea) { p.hold = 'sitTea'; setPlay(p, 'sitTea', 1, rnd()); } p.y = s.y - .45; p.placed = true; return true; } }
    if (count.vendor + count.stand < MAX.vendor + MAX.stand && r < .8) { const s = freeItem(spotCells, fx, fz, span, s => near(s) && !blocked(s.x, s.z, .12) && clearOfPeople(s.x, s.z, p, .5) && !onLaneMiddle(s.x, s.z));
      if (s) { const vend = /vend|shop|serve|stall|sell|counter|waiter/i.test(s.kind || ''), role = vend ? 'vendor' : 'customer'; if (vend ? count.vendor < MAX.vendor : count.stand < MAX.stand) { forget(p); if (inNewCairo(s.x, s.z)) post(p, s); else dress(p, zoneAt(s.x, s.z), vend ? false : undefined); s.taken = true; p.spot = s; stay(p, role, s.x, s.z, s.yaw || 0, vend ? 'vendor' : 'stand', vend ? 'vendor' : 'idle'); p.placed = true; return true; } } }
    const s = sample(fx, fz, span) || sample(hero.x, hero.z, 115); if (!s || !clearOfPeople(s.x, s.z, p, 1.2)) return false;
    forget(p); const zone = inNewCairo(s.x, s.z) ? 'newcairo' : s.e.zone; dress(p, zone);
    if (count.talk < MAX.talk - 1 && rnd() < .14 && s.e.hw > 1) { const q = spare(p); if (q) { const e = s.e, side = rnd() < .5 ? 1 : -1, x = s.x - e.uz * side * (e.hw - .1), z = s.z + e.ux * side * (e.hw - .1); if (!blocked(x, z, .26) && !blocked(x + e.ux, z + e.uz, .26)) { forget(q); dress(q, zone); const yaw = atan2(e.ux, e.uz); stay(p, 'talk', x, z, yaw, 'talk', 'talk'); stay(q, 'talk', x + e.ux, z + e.uz, yaw + PI, 'talk', 'idle'); p.mate = q; q.mate = p; p.lead = true; p.placed = q.placed = true; api.stats.recycled++; return true; } } }
    walkAt(p, s, rnd() < .5 ? 1 : -1); p.placed = true;
    if (rnd() < PAIRS[zone] && s.e.hw > .8 && s.e.kind !== 'tlane') { const q = spare(p); if (q) { forget(q); dress(q, zone, p.kin === 'woman' ? rnd() < .35 : rnd() < .7); walkAt(q, s, p.dir); q.buddy = p; p.follower = q; q.side = rnd() < .5 ? 1 : -1; p.vt = q.vt = min(p.vt, q.vt, 1.3); q.off = p.off + q.side * .62; const ux = s.e.ux * p.dir, uz = s.e.uz * p.dir; place(q, p.x - uz * q.side * .62, p.z + ux * q.side * .62, p.yaw); if (blocked(q.x, q.z, .2)) place(q, p.x - ux * .8, p.z - uz * .8, p.yaw); q.placed = true; api.stats.recycled++; } }
    return true;
  };
  const onLaneMiddle = (x, z) => { const e = nearestEdge(x, z); if (!e || e.kind !== 'tlane') return false; return abs((x - e.a.x) * e.uz - (z - e.a.z) * e.ux) < 2.1 && (x - e.a.x) * e.ux + (z - e.a.z) * e.uz > -1; };
  // somebody who can be taken away without anyone seeing him go
  const gone = p => { if (p.local || p.spot && p.spot.must && hypot(p.spot.x - hero.x, p.spot.z - hero.z) < 125) return false; if (p.state === 'act' || p.onSeat && p.state !== 'sit') return false; const d = hypot(p.x - hero.x, p.z - hero.z); if (first) return !p.placed; const sp = hypot(hero.vx, hero.vz), behind = sp > 8 && (p.x - hero.x) * hero.vx + (p.z - hero.z) * hero.vz < -12 * sp; return d > 122 || (d > 45 || behind) && !inView(p.x, p.z, 2.5); };
  const spare = not => { let best = null, far = first ? -1 : 75; for (let i = 0; i < list.length; i++) { const q = list[i]; if (q === not || q.buddy || q.follower || q.mate || !gone(q)) continue; const d = first ? (q.placed ? -2 : 0) : hypot(q.x - hero.x, q.z - hero.z); if (d > far) { far = d; best = q; } } return best; };
  // every so often: take round the ones left furthest behind
  const recycle = n => { for (let k = 0; k < n; k++) { let near = 0; for (let i = 0; i < list.length; i++) { const q = list[i]; if (!q.local && hypot(q.x - hero.x, q.z - hero.z) < 85) near++; }
      if (k === 0) fillMust(); fillWall();
      const p = spare(null); if (!p) return; const d = hypot(p.x - hero.x, p.z - hero.z); if (d < 95 && near > 78 && hypot(hero.vx, hero.vz) < 8) return;
      const ox = p.x, oz = p.z, od = d, was = inView(ox, oz, .8); if (!respawn(p)) return; api.stats.recycled++; if (was && od < 70) api.stats.popOut++; const nd = hypot(p.x - hero.x, p.z - hero.z); if (nd < 70 && inView(p.x, p.z, .8)) api.stats.popIn++; } };
  // spots that must be manned (the food carts): filled before anybody else, and kept
  // a few friends are always sitting along the low wall at the petrol station
  function fillWall() { for (let i = 0; i < wallSeats.length; i++) { const s = wallSeats[i]; if (s.taken) continue; const d = hypot(s.x - hero.x, s.z - hero.z); if (d > 110 || !first && d < 30 && inView(s.x, s.z) || !first && d > 80) continue;
      const p = spare(null); if (!p) return; p.placed = false; forget(p); dress(p, 'youth', undefined, YOUNG[(i + 1) % 4]); const c = new THREE.Color(YTOP[(i * 2 + 5) % YTOP.length]); p.st.set([c.r, c.g, c.b], 0); p.bag = false; p.cup = i % 2 === 0; s.taken = true; p.seat = s; stay(p, 'sit', s.x, s.z, s.yaw || 0, 'sit', 'sit'); const clip = p.cup ? 'sitTea' : i % 3 === 0 ? 'sit' : 'sitTalk'; p.hold = clip; setPlay(p, clip, 1, rnd()); p.y = s.y - .45; p.placed = true; } }
  function fillMust() { for (let i = 0; i < mustSpots.length; i++) { const s = mustSpots[i]; if (s.taken) continue; const d = hypot(s.x - hero.x, s.z - hero.z); if (d > 120 || !first && d < 30 && inView(s.x, s.z)) continue;
      const p = spare(null); if (!p) return; const [role, state, clip] = manned(s); p.placed = false; forget(p); if (isPost(s)) post(p, s); else dress(p, zoneAt(s.x, s.z), role === 'vendor' ? false : undefined); s.taken = true; p.spot = s; stay(p, role, s.x, s.z, s.yaw || 0, state, clip); if (s.kind === 'lean') p.hold = clip; p.placed = true; } }
  // ---- Al Maw2af: everybody in his place when the hero comes near, put away when he has left
  const dressAs = (p, name) => { const k = NAMES.indexOf(name), look = makeLook(name, rnd); p.face = 0; p.cup = p.bag = p.modern = false; p.station = null; crowd.move(p, archOf[k]); Object.assign(p, { name, st: look.st, sh: look.sh, sw: look.sw, kin: look.kin, vendor: look.vendor, speed: look.speed, wide: look.wide }); p.vt = rg(.85, 1.4) * (.35 + .65 * p.speed); p.clip = null; p.bW = 0; };
  const mqDress = (p, kind) => { const men = MQ_MEN[kind]; if (men) return dressAs(p, pick(men)); let t = 0; for (const w of MQ_DRESS) t += w; let r = rnd() * t, k = 0; for (; k < MQ_DRESS.length - 1; k++) if ((r -= MQ_DRESS[k]) <= 0) break; dressAs(p, uncover(NAMES[k], 'mawqaf')); };
  const mqPark = () => { mqOn = MQ_LIVE.active = false; MQ_LIVE.callers.length = 0; api.stats.station = 0; for (const s of mqSeats) s.taken = false; for (const s of mqSpots) s.taken = false; for (const p of locals) { forget(p); p.state = 'walk'; place(p, hero.x + 500, hero.z + 500, 0); p.vis = false; p.e = edges[0]; setPlay(p, 'idle', 1, 0); p.placed = true; } };
  const mqFill = () => { mqPark(); if (!mqSpots.length && !mqSeats.length) return; mqOn = MQ_LIVE.active = true; let n = 0;
    for (const s of mqSpots) { if (n >= locals.length) break; const p = locals[n++], vend = s.kind.endsWith('-vendor'); mqDress(p, s.kind); s.taken = true; p.spot = s; stay(p, vend ? 'vendor' : 'customer', s.x, s.z, s.yaw || 0, vend ? 'vendor' : 'stand', s.clip || (vend ? 'vendor' : 'idle')); p.hold = s.clip || null; p.holds = s.holds ? HOLD[s.holds] : null; if (s.kind === 'mq-caller') MQ_LIVE.callers.push(p); }
    const free = mqSeats.map(s => [s.tea ? rnd() * .3 : rnd(), s]).sort((a, b) => a[0] - b[0]).map(a => a[1]);
    let sat = 0; for (const s of free) { if (sat >= MQ_SIT || n >= locals.length) break; if (!clearOfPeople(s.x, s.z, locals[n], .42)) continue; const p = locals[n++]; sat++; mqDress(p, 'mq-sit'); s.taken = true; p.seat = s; const clip = s.tea ? 'sitTea' : rnd() < .34 ? 'sitTalk' : 'sit'; stay(p, 'sit', s.x, s.z, s.yaw || 0, 'sit', clip); p.hold = clip; p.holds = s.tea ? HOLD.glass : null; p.y = s.y - .45; }
    // the rest are on their way somewhere, most of them with something in the hand
    for (; n < locals.length && mqEdges.length; n++) { const p = locals[n]; mqDress(p, 'mq-walk'); let e, t, x, z; for (let k = 0; k < 8; k++) { e = pick(mqEdges); if (e.uz && rnd() < .7) continue; t = rg(.1, .9) * e.len; x = e.a.x + e.ux * t; z = e.a.z + e.uz * t; if (inMawqaf(x, z) && !blocked(x, z, .3) && clearOfPeople(x, z, p, 1.2)) break; } walkAt(p, { x, z, e }, rnd() < .5 ? 1 : -1); p.holds = [HOLD.duffel, HOLD.shop, HOLD.pack, HOLD.shop, null, HOLD.duffel, HOLD.pack][n % 7]; p.vis = true; }
    for (const p of locals) p.vis = p.x < 400 && p.z < 400; api.stats.station = n; };
  const mqDist = () => hypot(max(MAWQAF.x0 - hero.x, 0, hero.x - MAWQAF.x1), max(MAWQAF.z0 - hero.z, 0, hero.z - MAWQAF.z1));
  function populate() { first = true; for (const s of seats) s.taken = false; for (const s of spots) s.taken = false; for (const p of list) { forget(p); p.placed = false; p.state = 'walk'; } for (const k in count) count[k] = 0; mqPark();
    fillMust(); fillWall();
    for (let i = 0; i < list.length; i++) { const p = list[i]; for (let t = 0; t < 8 && !p.placed; t++) respawn(p); }
    for (const p of list) if (!p.placed) { place(p, hero.x + 500, hero.z + 500, 0); p.vis = false; p.e = edges[0]; setPlay(p, 'idle', 1, 0); p.placed = true; } if (mqDist() < MQ_IN) mqFill(); first = false; }
  populate();

  // ---- per-frame behaviour
  let lastY = 0, fallMax = 0, landT = 0, tClock = 0, recT = 0, step = 0;
  const low = (p, h) => (h.y ?? 0) - p.y < 1.8;
  const gaze = (p, h, dh, dt, range = 8) => { let ty = 0, tp = 0; const L = p.shot > 0 ? null : p.look;   // serving: the eyes are on the customer
    if (L) { const d = hypot(L.x - p.x, L.z - p.z); ty = cl(wrap(atan2(L.x - p.x, L.z - p.z) - p.yaw), -1.2, 1.2) * (p.kin === 'woman' ? .6 : 1); tp = -cl(atan2(L.y - (p.y + 1.6 * p.sh), max(d, .5)) - (p.lean || 0), -.35, p.kin === 'woman' ? .5 : .75); const k = min(1, dt * (p.lookK || 4)); p.hy += (ty - p.hy) * k; p.hp += (tp - p.hp) * k; return; }
    if (dh < range && p.state !== 'startle') { const b = atan2(h.x - p.x, h.z - p.z); ty = cl(wrap(b - p.yaw), -1.15, 1.15) * (p.kin === 'woman' ? .6 : 1) * ss(range, range * .55, dh); tp = -cl(atan2((h.y ?? 0) + 1.5 - (p.y + 1.6 * p.sh), max(dh, .5)), -.45, .45) * ss(range, range * .55, dh); }
    if (p.clip === 'phone' && dh > 3) { ty *= .2; tp = 0; } const k = min(1, dt * 5); p.hy += (ty - p.hy) * k; p.hp += (tp - p.hp) * k; };
  function startle(p, h, dh) { if (p.state !== 'walk' && p.state !== 'stand' && p.state !== 'talk' && p.state !== 'vendor') return; p.state = 'startle'; p.t = 0; playClip(assets, p, 'startle', 0, .2); p.rate = 1; p.v = 0; p.fleeing = dh < 3.2 || p.role === 'walk'; face(p, atan2(h.x - p.x, h.z - p.z), 1, 1); react(p, 'startle'); }

  // ---------- walking: along an edge, choosing the next one at its end, waiting at the kerb until the road is clear
  const nextEdge = (e, n, dir, own, modern = null) => { if (n.edges.length === 1) return e; let sum = 0; const ux = e.ux * dir, uz = e.uz * dir;
    for (let i = 0; i < n.edges.length; i++) { const o = n.edges[i]; if (o === e) continue; const d = o.a === n ? 1 : -1, ahead = ux * o.ux * d + uz * o.uz * d; o.nc ??= inNewCairo((o.a.x + o.b.x) / 2, (o.a.z + o.b.z) / 2); o.pw = own && o.kind !== 'mq' || modern !== null && o.nc !== modern ? 0 : (o.kind === 'cross' ? (ahead > .5 ? .7 : .25) : o.w + .15) * (ahead > .5 ? 2.2 : 1); sum += o.pw; }
    let r = rnd() * sum; for (let i = 0; i < n.edges.length; i++) { const o = n.edges[i]; if (o === e) continue; r -= o.pw; if (r <= 0 && o.pw > 0) return o; } return e; };
  const enter = (p, e, n) => { p.dir = e.a === n ? 1 : -1; p.e = e; p.off = offFor(p, e); p.wait = null; };
  function stepWalk(p, dt, h, dh, time) {
    let e = p.e; if (!e) { p.e = e = nearestEdge(p.x, p.z); p.off = offFor(p, e); }
    const dir = p.dir, ux = e.ux * dir, uz = e.uz * dir, rx = -uz, rz = ux, A = dir > 0 ? e.a : e.b, B = dir > 0 ? e.b : e.a;
    const along = (p.x - A.x) * ux + (p.z - A.z) * uz, lat = (p.x - A.x) * rx + (p.z - A.z) * rz, rem = e.len - along;
    const bud = p.buddy && p.buddy.state === 'walk' && abs(p.buddy.x - p.x) < 7 && abs(p.buddy.z - p.z) < 7 ? p.buddy : null, mate = bud || p.follower;
    let vt = e.kind === 'cross' ? max(1.35, p.vt) : p.vt, push = 0, slow = null;
    if (p.wait) { p.waitT += dt; const d = hypot(B.x + rx * p.off - p.x, B.z + rz * p.off - p.z);
      if (d < 1.1 || rem < .5) { p.v = 0; if ((p.t += dt) > .4) { p.t = 0; if (crossClear(p.wait, time, p.wait.len / 1.4)) enter(p, p.wait, B); else if (p.waitT > 28) { p.dir = -dir; p.wait = null; } } setPlay(p, 'idle', 1); if (p.wait) face(p, atan2(p.wait.ux * (p.wait.a === B ? 1 : -1), p.wait.uz * (p.wait.a === B ? 1 : -1)), dt, 4); return; } }
    else if (rem < max(1.1, min(2, abs(p.off) + .4))) { const nx = nextEdge(e, B, dir, p.local && e.kind === 'mq', !!p.modern); if (nx === e) { p.dir = -dir; p.off = offFor(p, e); return; } if (nx.kind === 'cross' && e.kind !== 'cross') { p.wait = nx; p.waitT = 0; p.t = .3; } else enter(p, nx, B); return; }
    // wedged against a stall or a crowd and getting nowhere: turn round
    if ((p.since += dt) > 3) { if (!p.wait && hypot(p.x - p.was.x, p.z - p.was.z) < .7) { p.dir = -dir; p.off = offFor(p, e); p.stuck = 0; } p.since = 0; p.was.x = p.x; p.was.z = p.z; }
    // others: slow behind someone, pass him, keep out of each other
    for (let j = 0; j < list.length; j++) { const q = list[j]; if (q === p || q === mate) continue; const ox = q.x - p.x, oz = q.z - p.z; if (ox > 3 || ox < -3 || oz > 3 || oz < -3) continue; const fwd = ox * ux + oz * uz, side = ox * rx + oz * rz, d2 = ox * ox + oz * oz;
      if (d2 < 1.4) { const k = (1.2 - sqrt(d2)) / 1.2; push -= (side >= 0 ? 1 : -1) * k * 1.4 * (abs(side) < .05 ? (p.id > q.id ? 1 : -1) : 1); }
      if (fwd > 0 && fwd < 3.2 && abs(side) < .75 && (q.v || 0) < p.vt - .08 && (!slow || fwd < slow.f)) slow = { f: fwd, s: side };
      if (fwd > 0 && fwd < 1.5 && abs(side) < .55) { vt = min(vt, max(q.v || 0, .25) * .95 + (fwd - .75) * .8); push -= (side >= 0 ? 1 : -1) * .8; } }
    let want = p.off;
    if (slow && e.kind !== 'tlane') want = lat + slow.s + (lat + slow.s > 0 ? -.8 : .8);
    if (bud) { const lead = (bud.x - p.x) * ux + (bud.z - p.z) * uz; if (bud.e === e && bud.dir === dir) want = (bud.x - A.x) * rx + (bud.z - A.z) * rz + p.side * .62; if (abs(lead) < 2) vt = min(vt + .35, cl(bud.v + lead * 1.1, 0, p.vt + .5)); else vt = lead > 0 ? p.vt + .5 : max(.3, bud.v - .5); }
    want = cl(want + cl(push, -1.2, 1.2) * .6, -e.hw, max(e.hw, p.off));
    // a tuk-tuk or motorbike in the lane: step back against the wall
    const cars = LIVE.cars;
    if (cars && e.kind === 'tlane') for (let i = 0; i < cars.length; i++) { const c = cars[i]; if (c.narrow && abs(c.x - p.x) < 7 && abs(c.z - p.z) < 7 && !blocked(A.x + ux * along + rx * (lat >= 0 ? 1 : -1) * e.hw, A.z + uz * along + rz * (lat >= 0 ? 1 : -1) * e.hw, .2)) { want = (lat >= 0 ? 1 : -1) * (e.hw + .08); break; } }
    const hdx = h.x - p.x, hdz = h.z - p.z;
    if (dh < 3.2 && low(p, h)) { const k = ss(3.2, 1.0, dh), hs = hdx * rx + hdz * rz, hf = hdx * ux + hdz * uz; want -= (hs >= 0 ? 1 : -1) * k * 1.2; if (hf > 0 && abs(hs) < .9 && hf < 2.4) vt = min(vt, max(0, (hf - 1.1) * .7)); }
    // something in the way: look to either side of it
    if (boxes.length) { const ahead = .9 + p.v * .5, px = p.x + ux * ahead, pz = p.z + uz * ahead; if (blocked(px, pz, .22)) { let best = 0; for (let i = 0; i < 6; i++) if (!blocked(px + rx * OFFS[i], pz + rz * OFFS[i], .22)) { best = OFFS[i]; break; } if (best) want = lat + best * 1.3; else { vt = .2; p.stuck += dt; } } else p.stuck = max(0, p.stuck - dt * .5); }
    if (vt < .1) p.stuck += dt * .6;
    if (p.stuck > 3.5 && e.kind !== 'cross') { p.dir = -dir; p.stuck = 0; p.off = offFor(p, e); return; }
    p.v += (max(0, vt) - p.v) * min(1, dt * (vt < p.v ? 5 : 1.8));
    const look = 1.5, tx = A.x + ux * (along + look) + rx * want - p.x, tz = A.z + uz * (along + look) + rz * want - p.z, b = atan2(tx, tz), err = abs(wrap(b - p.yaw));
    face(p, b, dt, err > 1 ? 7 : 4.5); let v = p.v * (err > 1.4 ? .35 : 1);
    // never into the side of something that is moving
    if (cars && p.onRoad) for (let i = 0; i < cars.length; i++) { const c = cars[i]; if (c.sp < .3 || c.y > 2.5) continue; const dx = p.x + sin(p.yaw) * .55 - c.x, dz = p.z + cos(p.yaw) * .55 - c.z; if (dx * dx + dz * dz > 12) continue; const s = sin(c.yaw), k = cos(c.yaw); if (abs(dx * k - dz * s) < c.hx + .15 && abs(dx * s + dz * k) < c.hz + .15) { v = 0; p.v = 0; break; } }
    p.x += sin(p.yaw) * v * dt; p.z += cos(p.yaw) * v * dt;
    if (p.v < .12) setPlay(p, 'idle', 1); else { walkClip(p, p.v); setPlay(p, wcName, wcRate); }
  }
  // ---- standing around, talking, serving, sitting
  function stepStatic(p, dt) {
    const h = p.home; p.v = 0;
    if (p.shot > 0) { p.shot -= dt; const done = 1 - p.shot / p.shotDur; if (p.shotClip === 'give') p.holds = done > .69 && done < .93 ? HOLD.food : null;   // a one-shot asked for by act()
      if (p.shot <= 0) { endShot(p); setPlay(p, p.hold || 'vendor', 1); } face(p, h.yaw, dt, 4); return; }
    if (p.state === 'sit') { p.x = h.x; p.z = h.z; face(p, h.yaw, dt, 10); setPlay(p, p.hold || 'sit', 1); return; }
    if (p.hold) { if (p.spot && p.spot.clip2) { if (p.t > p.tn) { p.t = 0; p.tn = rg(3, 8); p.alt = !p.alt; } setPlay(p, p.alt ? p.spot.clip2 : p.hold, 1); } else setPlay(p, p.hold, 1); face(p, h.yaw, dt, 4); return; }
    if (p.station === 'hang') { if (p.t > p.tn) { p.t = 0; p.tn = rg(2.5, 7); const r = rnd(); p.doing = p.cup && r < .3 ? 'sip' : p.spot?.i === 0 && !p.cup && r < .55 ? 'show' : r < .5 ? 'vibe' : r < .7 ? 'talk' : r < .8 ? 'laugh' : r < .9 && !p.cup ? 'phone' : 'vibe'; }
      setPlay(p, p.doing || 'vibe', 1); face(p, h.yaw, dt, 4); return; }
    if (p.station === 'attendant' || p.station === 'guard') { if (p.t > p.tn) { p.t = 0; p.tn = rg(4, 10); p.alt = rnd() < .3; } setPlay(p, p.alt ? 'talk' : 'idle', 1); face(p, h.yaw, dt, 4); return; }
    if (p.state === 'vendor') { if (p.t > p.tn) { p.t = 0; p.tn = rg(4, 9); p.alt = !p.alt; } setPlay(p, p.alt ? 'idle' : 'vendor', 1); }
    else if (p.state === 'talk') { if (p.t > p.tn) { p.t = 0; p.tn = rg(3, 6.5); if (p.lead) p.talking = !p.talking; } const talking = p.lead ? p.talking !== false : !(p.mate && p.mate.talking !== false); setPlay(p, talking ? 'talk' : 'idle', 1); }
    else { if (p.t > p.tn) { p.t = 0; p.tn = rg(5, 12); p.alt = rnd() < .4; } setPlay(p, p.alt ? 'phone' : 'idle', 1); }
    face(p, h.yaw, dt, 4);
  }
  const endShot = p => { p.shot = 0; p.holds = null; p.alt = false; p.t = 0; p.tn = rg(4, 9); };
  // without the crowd module: jump back, run, walk home
  function stepShock(p, dt, h, dh) {
    if (p.state === 'startle') { if (p.t > .5 && p.fleeing) { p.state = 'flee'; p.t = 0; p.fleeT = rg(2.6, 4); } else if (p.t > 1.4) resume(p); face(p, atan2(h.x - p.x, h.z - p.z), dt, 3); return; }
    if (p.state === 'flee') { face(p, atan2(p.x - h.x, p.z - h.z), dt, 8); p.v += (4 - p.v) * min(1, dt * 4); const nx = p.x + sin(p.yaw) * p.v * dt, nz = p.z + cos(p.yaw) * p.v * dt; if (!blocked(nx, nz, .4) && open(nx, nz)) { p.x = nx; p.z = nz; } else p.yaw += dt * 3; walkClip(p, p.v); setPlay(p, wcName, wcRate); if (p.t > p.fleeT && dh > 8 || p.t > 9) resume(p); return; }
    if (p.state === 'watch' || p.state === 'film') { setPlay(p, p.state === 'film' ? 'film' : 'idle', 1); face(p, atan2(h.x - p.x, h.z - p.z), dt, 2.2); if (p.t > p.tn || dh < 6) resume(p); return; }
    const hm = p.home, d = hypot(hm.x - p.x, hm.z - p.z); if (d < .25) { p.state = p.role === 'customer' ? 'stand' : p.role; p.x = hm.x; p.z = hm.z; } else { face(p, atan2(hm.x - p.x, hm.z - p.z), dt, 6); p.v = 1.2; p.x += sin(p.yaw) * p.v * dt; p.z += cos(p.yaw) * p.v * dt; walkClip(p, p.v); setPlay(p, wcName, wcRate); if (p.t > 20) resume(p, true); }
  }
  const inRiver = (x, z) => x < -145.4 && x > -300.4 && abs(z - 43) > 6.6;
  const open = (x, z) => x > PLAY.x0 + 2 && x < PLAY.x1 - 1 && z > PLAY.z0 + 1 && z < PLAY.z1 - 1 && !inRiver(x, z);
  // back to what they were doing
  const resume = (p, walk) => { if (p.role === 'walk' || walk) { if (p.role !== 'walk') forget(p); p.state = 'walk'; p.e = nearestEdge(p.x, p.z); p.off = offFor(p, p.e); p.wait = null; p.stuck = 0; } else if (p.role === 'sit' && p.seat) { p.state = 'sit'; p.x = p.home.x; p.z = p.home.z; } else if (hypot(p.home.x - p.x, p.home.z - p.z) > .3) p.state = 'home'; else p.state = p.role === 'customer' ? 'stand' : p.role; p.t = 0; p.tn = rg(3, 7); };

  api.update = function update(dt, time, h) {
    dt = min(dt, .05); tClock += dt; step++; const hx = h.x, hz = h.z, hs = hypot(h.vx || 0, h.vz || 0);
    if (abs(hx - hero.x) > 30 || abs(hz - hero.z) > 30) { hero.x = hx; hero.z = hz; api.director?.reset?.(); populate(); }       // he was put somewhere else at once: a cut, not a walk
    hero.x = hx; hero.z = hz; hero.vx = h.vx || 0; hero.vz = h.vz || 0;
    const vy = dt > 0 ? ((h.y || 0) - lastY) / dt : 0; lastY = h.y || 0; if (abs(vy) < 60) { if (vy < -6) fallMax = min(fallMax, vy); else if (vy > -1.5 && fallMax < -8) { landT = .7; fallMax = 0; } else if (vy > -1.5) fallMax = 0; } landT = max(0, landT - dt);
    const fight = !!h.busy, threat = fight || (!!h.riding && hs > 5.2) || landT > 0;
    if (mqOn ? mqDist() > MQ_OUT : mqDist() < MQ_IN && (mqSpots.length || mqSeats.length)) mqOn ? mqPark() : mqFill();
    if ((recT -= dt) <= 0) { recT = .1; recycle(hs > 8 ? 5 : 3); }
    let walking = 0, watching = 0, fleeing = 0, still = 0; const D = api.director, W = LIVE.walkers; W.length = 0;
    D?.begin(dt, h);
    for (let i = 0; i < list.length; i++) { const p = list[i], s = softs[i], dx = hx - p.x, dz = hz - p.z, dh = hypot(dx, dz); p.cool = max(0, p.cool - dt);
      if (p.onRoad) W.push(p);
      if (p.local && !mqOn) { p.vis = false; s.x = p.x; s.z = p.z; continue; }
      p.vis = dh < 130; p.acc += dt; s.x = p.x; s.z = p.z;
      if (dh > 45 && ((step + i) & 3) && p.state !== 'act' || dh > 130 && p.state !== 'act') continue;      // the far ones move in bigger, rarer steps
      const d = min(p.acc, .05); p.acc = 0; p.t += d;
      if (D) D.person(p, d, h, dh); else if (threat && dh < 7) startle(p, h, dh); else if (fight && dh > 8 && dh < 14 && p.curious && p.cool <= 0 && (p.state === 'walk' || p.state === 'stand' || p.state === 'talk')) { p.state = p.film ? 'film' : 'watch'; p.t = 0; p.tn = rg(5, 9); p.cool = 14; react(p, p.state); }
      if (p.shot > 0 && p.state !== 'vendor') endShot(p);                              // something else took them off their work
      switch (p.state) {
        case 'act': if (p.mode === 'flee') fleeing++; else watching++; D.act(p, d, h, dh); break;
        case 'walk': walking++; stepWalk(p, d, h, dh, time); break;
        case 'vendor': case 'talk': case 'stand': case 'sit': still++; stepStatic(p, d); break;
        default: if (p.state === 'flee') fleeing++; stepShock(p, d, h, dh);
      }
      advance(p, d); gaze(p, h, dh, d, p.state === 'sit' ? 6 : 8);
      if (p.onSeat && p.seat) { s.x = p.x; s.z = p.z; p.y += cl(p.seat.y - .45 - p.y, -d, d); continue; }
      if (p.state !== 'sit') {
        if (dh < .85 && low(p, h)) { const k = (.85 - dh) / max(dh, .05); p.x -= dx * k; p.z -= dz * k; }
        // nobody walks through anybody
        if (dh < 60) for (let j = 0; j < list.length; j++) { const q = list[j]; if (q === p) continue; const ox = p.x - q.x, oz = p.z - q.z; if (ox > .46 || ox < -.46 || oz > .46 || oz < -.46) continue; const e2 = ox * ox + oz * oz; if (e2 >= .2116) continue; const e = sqrt(e2) || .01, k = (.46 - e) / e * (q.state === 'sit' || q.state === 'vendor' ? 1 : .5); p.x += (e2 > 1e-6 ? ox : .1) * k; p.z += oz * k; }
        if (boxes.length) pushOut(p);
      }
      if (inRiver(p.x, p.z)) p.x = p.x > -222 ? -145.4 : -300.4;
      const gy = p.state === 'sit' && p.seat ? p.seat.y - .45 : ground(p.x, p.z), dy = gy - p.y; p.y += abs(dy) < .02 ? dy : Math.sign(dy) * min(abs(dy), d * 2.5);
      if (((step >> 2) + i) % 6 === 0) { const sf = surface(p.x, p.z); p.onRoad = sf === 'road' || sf === 'lane' && (p.state !== 'sit' && p.state !== 'vendor' && p.state !== 'stand'); }
      s.x = p.x; s.z = p.z; }
    hands(); wear(hx, hz);
    api.stats.walking = walking; api.stats.watching = watching; api.stats.fleeing = fleeing; api.stats.static = still; api.stats.drawn = crowd.stats.drawn; crowd.stats.drawn = 0;
  };

  // for web/mods/crowd.js: api.director = { begin(dt, hero), person(p, dt, hero, dh), act(p, dt, hero, dh) } takes over the reactions.
  // A person with state 'act' is moved only by the director; it hands them back through kit.geo.resume.
  api.director = null;
  /** The vendor within 2.5 m of (x, z) plays `clip` once over `seconds`, then goes back to work. False if nobody there is free to. */
  api.act = (x, z, clip, seconds) => { let best = null, bd = 2.5; for (let i = 0; i < list.length; i++) { const p = list[i]; if (p.role !== 'vendor' || p.state !== 'vendor' || !p.placed) continue; const d = hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } }
    const c = best && assets.archs[best.arch].info[clip]; if (!c || !(seconds > 0)) return false;
    best.shot = best.shotDur = seconds; best.shotClip = clip; best.holds = null; api.kit.replay(best, clip, 0, .25, c.dur / seconds); return true; };
  // somebody to greet the hero: ok(p) says who may; he turns to him and waves. Returns the person
  api.greet = (hx, hz, ok) => { let best = null, bd = 6; for (const p of list) { if (!p.vis || !['stand', 'walk', 'vendor', 'talk', 'sit'].includes(p.state) && !(p.state === 'act' && p.mode !== 'flee')) continue; const d = hypot(p.x - hx, p.z - hz); if (d > 1.4 && d < bd && ok(p)) { bd = d; best = p; } }
    if (best && best.role === 'vendor') api.act(best.x, best.z, 'wave', 2.2); return best; };
  // the town's own geometry, so the director does not have to know the plan
  const geo = {
    road: (x, z) => surface(x, z) === 'road', open, resume,
    // the nearest place to stand off the road
    pavement: p => { const e = nearestEdge(p.x, p.z), s = max(0, min(e.len, (p.x - e.a.x) * e.ux + (p.z - e.a.z) * e.uz)); return [e.a.x + e.ux * s, e.a.z + e.uz * s]; },
    // where a walker who stopped to watch goes back to
    home: p => { const [x, z] = geo.pavement(p); return [x, z]; } };
  api.kit = { list, bring: () => false, assets, blocked, ground, face, rnd, STAND_Z, geo, play: setPlay, walk: (p, v, rate = 1) => { walkClip(p, v); setPlay(p, wcName, wcRate * rate); },
    replay: (p, name, phase = 0, fade = .25, rate = 1) => { p.clip = fade > 0 ? '' : null; if (fade > 0 && p.info) { p.bRow = p.row; p.bN = p.info.loop ? p.n : -p.n; p.bFr = p.fr; p.bW = 1; p.bRate = 0; p.bFade = fade; } setClip(assets, p, name, phase); p.rate = rate; if (!fade) p.bW = 0; } };
  api.cam = crowd.camFr; api.crowd = crowd; api.assets = assets; api.list = list;
  return api;
}
