// Walk-in rooms of the GUC campus (a fan-made likeness). The exterior draws the outside faces and keeps the walls solid;
// this draws the inside, adds what is solid in it, keeps the camera in the room and the hero under the ceiling.
// A room is built the first time he comes near its door, and hidden when he is far.
import * as THREE from 'three';
import { makeSpot } from '../../quests/spot.js';
import { makeKit, makeRoom, rnd, cl } from './kit.js';
import { ROOMS, inner } from './rooms.js';
const { min, max, hypot, sin, cos, exp, PI } = Math;
const HEAD = 1.75, BLOCK = ['KeyE', 'KeyR', 'KeyH']; // cables and the horse stay outdoors

export const DOORS = [
  { id: 'lobby', x: 320, z: 148, box: { x0: 304.6, x1: 330.4, z0: 148, z1: 158.1 } }, { id: 'hall', x: 343.7, z: 168, box: { x0: 336, x1: 351.4, z0: 168, z1: 180 } },
  { id: 'lab1', x: 312, z: 166, box: { x0: 304.4, x1: 319.3, z0: 166, z1: 178 } }, { id: 'lab2', x: 338, z: 190.6, box: { x0: 325.6, x1: 351.2, z0: 190.6, z1: 199.6 } },
].map(d => ({ yaw: PI, w: 3, h: 3.2, y: .15, ceil: 4.55, ...d }));

export async function makeInteriors(ctx, given = []) {
  const doors = DOORS.map(d => ({ ...d, ...given.find(g => g.id === d.id && g.box) }));
  const { S, R, st, cam, city, view, actor } = ctx;
  if (!city?.solid) return { step() {}, draw() {}, reset() {} };
  let kit = null, students = null, cur = null, blend = 0, camD = 0, camP = .3, cardT = 0, building = false;
  const rooms = doors.filter(d => ROOMS[d.id]).map(d => ({ d, def: ROOMS[d.id], K: inner(d.box), group: null, built: false, people: [], cams: [],
    spot: makeSpot(S, { x: d.x, y: city.floor(d.x, d.z - 1.25, 1), z: d.z - 1.25, r: .6 }) }));

  const card = document.createElement('div');
  card.style.cssText = 'position:fixed;left:50%;bottom:110px;transform:translateX(-50%);z-index:2;pointer-events:none;background:#0c1e2ae8;border:1px solid #ffffff1c;border-radius:12px;padding:10px 20px;color:#fff;text-align:center;opacity:0;transition:opacity .25s;font:14px system-ui';
  document.body.appendChild(card);

  function build(r) {
    kit ||= makeKit(ctx);
    const B = makeRoom(kit, r.d.y, r.d.ceil - .03), out = r.def.fn(B, kit.M, r.K, r.d);
    const group = new THREE.Group(); group.name = 'guc-in ' + r.d.id; group.visible = false;
    B.build(group); S.add(group);
    for (const [x0, x1, y0, y1, z0, z1] of B.solids) city.solid((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y0, y1);
    r.group = group; r.blockers = B.blockers; r.cams = out.cam; r.spots = out.people; r.built = true;
    R.compileAsync?.(group, cam, S).catch(() => {});
    people(r).catch(e => console.warn('guc interiors: students', e.message));
  }

  // a few of the city's own people, sitting and standing
  async function people(r) {
    const P = city.parts?.people; if (!P?.assets) return;
    const town = globalThis.KH_TOWN;
    const [{ makeCrowdMeshes, newPerson, playClip }, { makeLook }] = await Promise.all([import(`../../../${town}/people-render.js`), import(`../../../${town}/people-looks.js`)]);
    const assets = P.assets, names = assets.names;
    const WHO = ['youth_tee', 'girl_bob', 'youth_hoodie', 'girl_long', 'man_tee', 'girl_pony', 'girl_curly', 'man_polo', 'woman_tunic', 'girl_bun', 'man_shirt'].filter(n => names.includes(n));
    const list = r.spots.map((s, i) => { const name = WHO[(i * 3 + r.d.id.length) % WHO.length], look = makeLook(name, rnd, true), p = newPerson(assets, names.indexOf(name), look, { x: s.x, y: s.y ?? r.d.y, z: s.z, yaw: s.yaw, vis: true }); playClip(assets, p, s.clip, rnd(), 0); p.rate = .8 + rnd() * .3; return p; });
    const g = new THREE.Group(); r.group.add(g);
    const crowd = makeCrowdMeshes(g, assets, list, { lodDist: 7, farDist: 60, own: true });
    for (const rec of crowd.recs) rec.mesh.castShadow = false;
    r.people = list;
  }

  const roomAt = (x, z, grow = 0) => rooms.find(r => r.built && x > r.d.box.x0 - grow && x < r.d.box.x1 + grow && z > r.d.box.z0 + .2 - grow && z < r.d.box.z1 + grow && st.base + st.y < r.d.ceil);

  // ---- hooks into the game: go first for the keys, and last word on the ceiling
  ctx.mods?.unshift({
    key(code, down) { return !!(down && BLOCK.includes(code) && cur && !st.riding); },
    after() {
      const r = roomAt(st.x, st.z); if (!r || st.riding) return;
      const lim = r.d.ceil - HEAD - .2;
      if (st.base + st.y > lim && st.y > 0) { st.y = max(0, lim - st.base); if (st.vy > 0) st.vy = 0; }
    },
  });

  // no fighting indoors: the robots are parked while he is in a room (the quests' own peace switch, if they are on)
  let calm = false;
  function peace(on) {
    const { crew } = ctx, Q = ctx.mods?.find(m => m.Q)?.Q; if (!crew?.park || (!on && Q?.now)) { calm = on; return; }
    if (on !== calm) { if (Q?.peace) Q.peace(on); else crew.auto = !on; calm = on; if (on) { st.combat = 0; st.aim = null; } }
    if (on) for (const b of crew.bots) if (!b.down) crew.park(b);
  }

  function step(dt, inp) {
    cur = roomAt(st.x, st.z) || null;
    peace(!!cur);
    for (const r of rooms) {
      if (r.spot.step(dt, st, true)) { cardT = 5; card.innerHTML = `<div dir="rtl" style="font-size:18px">${r.def.ar}</div><b>${r.def.en}</b><div style="opacity:.7;font-size:12px">Walk in through the door</div>`; }
      if (r.group?.visible) for (const p of r.people) { const c = p.info; if (!c) continue; const k = dt * p.rate * c.n / c.dur; p.fr = c.loop ? (p.fr + k) % c.n : min(c.n - 1, p.fr + k); }
    }
    cardT = max(0, cardT - dt);
  }

  const T = new THREE.Vector3(), Pm = new THREE.Vector3(), L = new THREE.Vector3(), fwd = new THREE.Vector3();
  // how far the camera can go from T along the view before it meets a face of the room
  const reach = (b, t, dx, dy, dz, top) => { let k = 30; for (const [o, d, lo, hi] of [[t.x, dx, b.x0 + .22, b.x1 - .22], [t.y, dy, .4, top], [t.z, dz, b.z0 + .22, b.z1 - .22]]) { if (d > 1e-5) k = min(k, max(0, hi - o) / d); else if (d < -1e-5) k = min(k, max(0, o - lo) / -d); } return k; };

  function camera(dt, r) {
    const D = r.d, box = r.cams.find(c => c.when(st.x)) || r.K, k = dt ? 1 - exp(-dt * 8) : 1;
    T.set(cl(st.x, box.x0 + .24, box.x1 - .24), min(st.base + st.y * .8 + 1.45, D.ceil - .6), cl(st.z, box.z0 + .24, box.z1 - .24));
    const want = 4.3, base = cl(view.pitch + .08, .1, .9);
    // how far back at pitch p. Through the open door the camera may stay outside, so just inside it keeps its distance
    const far = p => { const cp = cos(p), dx = sin(view.yaw) * cp, dy = sin(p), dz = cos(view.yaw) * cp, d = min(want, reach(box, T, dx, dy, dz, D.ceil - .25));
      if (dz < -.05 && box.z0 < D.box.z0 + .5) { const u = (T.z - D.box.z0 - .18) / -dz, x = T.x + dx * u, y = T.y + dy * u; if (u > 0 && u < want && Math.abs(x - D.x) < D.w / 2 - .25 && y < D.y + D.h - .2 && d >= (T.z - box.z0 - .23) / -dz - .01) return want; }
      return d; };
    // the player's own pitch if it gives room enough; else up, a step at a time, only as far as the wall makes it
    let pick = base, got = far(base);
    for (const p of [.42, .62, .85, 1.05, 1.25]) { if (got >= 3) break; if (p <= base) continue; const d = far(p); if (d > got + .15) { got = d; pick = p; } }
    camP += (pick - camP) * k;
    const cp = cos(camP), dx = sin(view.yaw) * cp, dy = sin(camP), dz = cos(view.yaw) * cp;
    let d = far(camP);
    // a column in the way: come in to this side of it
    for (const c of r.blockers || []) { let t0 = 0, t1 = d, ok = true; for (const [o, v, lo, hi] of [[T.x, dx, c.x0 - .12, c.x1 + .12], [T.z, dz, c.z0 - .12, c.z1 + .12]]) { if (Math.abs(v) < 1e-5) { ok &&= o > lo && o < hi; continue; } const a = (lo - o) / v, b = (hi - o) / v; t0 = max(t0, min(a, b)); t1 = min(t1, max(a, b)); } if (ok && t0 < t1 && t0 > 1.3) d = t0 - .08; }
    camD = d < camD || !dt ? d : camD + (d - camD) * (1 - exp(-dt * 3));
    Pm.set(T.x + dx * camD, T.y + dy * camD, T.z + dz * camD);
    // look a little past him, so the room shows and not only his back
    L.set(T.x - sin(view.yaw) * .5, T.y - .12, T.z - cos(view.yaw) * .5);
  }

  function draw(dt, snap) {
    card.style.opacity = cardT > 0 ? '1' : '0';
    for (const r of rooms) r.spot.draw(dt || 0, st);
    for (const r of rooms) {
      const d = hypot(max(r.d.box.x0 - st.x, 0, st.x - r.d.box.x1), max(r.d.box.z0 - st.z, 0, st.z - r.d.box.z1));
      if (!r.built && !building && d < 28) { building = true; try { build(r); } catch (e) { console.warn('guc interiors:', r.d.id, e.message, e.stack); r.built = true; r.group = new THREE.Group(); r.spots = []; } building = false; break; }
      if (r.group) r.group.visible = d < (r.group.visible ? 34 : 30);
    }
    const r = roomAt(st.x, st.z);
    // how far in he is: 0 outside the door, 1 once well inside
    const depth = r ? cl((st.z - (r.d.box.z0 + .1)) / 1.0) : 0;
    blend = snap || !dt ? depth : blend + (depth - blend) * (1 - exp(-dt * 7));
    if (!r || st.riding) { if (blend < .01) { camD = 0; return; } }
    if (!r) return;
    camera(snap ? 0 : dt, r);
    const fov = innerWidth < innerHeight ? 66 : 50;
    cam.getWorldDirection(fwd).multiplyScalar(3).add(cam.position);
    cam.position.lerp(Pm, blend); fwd.lerp(L, blend); cam.lookAt(fwd);
    if (blend > .5) { cam.fov = fov; cam.updateProjectionMatrix(); actor.visible = hypot(cam.position.x - st.x, cam.position.z - st.z, cam.position.y - st.base - st.y - 1.2) > .8; }
  }

  return {
    step, draw, rooms,
    get inside() { return cur?.d.id || null; }, // not 'active': the campus stays drawn, it shows through the open doors
    reset() { peace(false); for (const r of rooms) r.spot.reset(); cardT = 0; blend = 0; camD = 0; cur = null; },
  };
}
