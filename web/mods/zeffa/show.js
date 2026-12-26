// The procession itself: who walks where, what they hold, the dancer's skirt, the walk to the hall or tent, and the party there.
import * as THREE from 'three';
import { guestList } from './cast.js';
import { BEAT, WALK_V } from './clips.js';
import { HALF } from './route.js';
const { sin, cos, atan2, hypot, min, max, abs, floor, PI, random } = Math, TAU = PI * 2;
const sm = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const SPEED = .55, PAVE = 6.82;
const CAR_R = 4.3, HOLD = 150;   // round a car with its streamers; the longest a leaving wedding waits to be looked away from

function skirtMaterial(kind) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  const C = kind ? ['#f2b705', '#1c3f94', '#c8102e', '#e8e2d0', '#0b6e4f', '#d4541c'] : ['#c8102e', '#f2b705', '#0b6e4f', '#e8e2d0', '#1c3f94', '#d4541c'];
  [[0, 26], [26, 60], [60, 72], [72, 140], [140, 156], [156, 216], [216, 232], [232, 256]].forEach(([y0, y1], i) => { g.fillStyle = C[i % 6]; g.fillRect(0, y0, 512, y1 - y0); });
  for (let x = 0; x < 512; x += 32) { for (const [y, r, k] of [[43, 13, 3], [106, 26, 1], [186, 22, 5]]) { g.fillStyle = C[(k + x / 32) % 6 | 0]; g.beginPath(); g.moveTo(x + 16, y - r); g.lineTo(x + 30, y); g.lineTo(x + 16, y + r); g.lineTo(x + 2, y); g.fill(); g.fillStyle = '#fff3d0'; g.beginPath(); g.arc(x + 16, y, r * .28, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,240,200,.8)'; g.lineWidth = 2; g.stroke(); } g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x, 0, 5, 256); }
  g.fillStyle = '#f0d27a'; for (const y of [24, 70, 154, 230]) g.fillRect(0, y, 512, 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: .8, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .1 });
}
// a full skirt as one sheet: u round, t from the waist to the hem. flare 0 hangs, 1 flies flat; lift raises the upper skirt over his head
function makeSkirt(mat, R, rep) {
  const NU = 72, NT = 7, g = new THREE.PlaneGeometry(1, 1, NU, NT), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rep, uv.getY(i));
  const base = []; for (let j = 0; j <= NT; j++) for (let i = 0; i <= NU; i++) base.push([i / NU, j / NT]);
  const mesh = new THREE.Mesh(g, mat); mesh.castShadow = false; mesh.frustumCulled = false; mesh.name = 'zaffa-skirt';
  return { mesh, shape(flare, phase, waist, lift, wob) {
    const p = g.attributes.position;
    base.forEach(([u, t], i) => { const a = u * TAU, wave = sin(a * 6 - phase * 2.2 + t * 2) * .06 * t * flare + sin(a * 3 + phase) * wob * t;
      const fold = (1 - flare) * .09 * sin(a * 16) * t, r = .165 + t * ((.13 + (R - .13) * flare) - .02) + fold + .03 * t;
      let y = waist - t * (.92 * (1 - flare) + .2 * flare) - .16 * flare * t * t + wave, rr = r;
      if (lift > 0) { y += lift * (t * .95 + .15 * sin(t * PI)); rr = r * (1 - lift * .3 * (1 - t)); }
      p.setXYZ(i, sin(a) * rr, y, cos(a) * rr); });
    p.needsUpdate = true; g.computeVertexNormals();
  } };
}

export async function makeShow(ctx, { folk, kit, decor, fx, convoy, closure }) {
  const { S, city } = ctx, props = new THREE.Group(); props.name = 'zaffa-props'; S.add(props); props.visible = false;
  const rnd = (() => { let s = 4242; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const cast = [], items = [];
  let batch = null;
  let spawned = false, brides = null;
  const skirts = [makeSkirt(skirtMaterial(0), .92, 3), makeSkirt(skirtMaterial(1), .72, 3), makeSkirt(skirtMaterial(0), .5, 2)];
  const belt = new THREE.MeshStandardMaterial({ color: 0x8a5a2a, roughness: .7 });
  function spawnAll() {
    const list = guestList(rnd, false);
    for (const g of list) add(g);
    // the bare-headed bride, and the dress of whichever of them is sitting
    const b2 = guestList(rnd, true)[0]; add(b2); b2.p.vis = false; brides = [cast[0], b2];
    // instruments and other things in the hand: all of them are parts of one batched mesh
    const item = (who, parts, place) => items.push({ who, place, parts, matrix: new THREE.Matrix4(), visible: true });
    const at = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s));
    const K = n => kit.geo[n][n === 'rose' ? 2 : 1];
    const pot = paint(new THREE.CylinderGeometry(.085, .06, .08, 14, 1, false), 0xc9a45c, .8), leaf = paint(new THREE.CircleGeometry(.04, 8).scale(1, .45, 1), 0x2f6a34, .7), stem = paint(new THREE.CylinderGeometry(.026, .016, .13, 10), 0xf7f2e8, .3), tail = paint(new THREE.BoxGeometry(.025, .34, .004), 0xf7f2e8, .3), wad = paint(new THREE.BoxGeometry(.13, .022, .066), 0x9db586, .9);
    const one = g => [[g, at()]];
    const bouquet = () => { const P = []; for (let i = 0; i < 26; i++) { const a = i * 2.4, k = sm(0, 1, i / 26), q = .085 * Math.sqrt(i / 26); P.push([K('rose'), at(cos(a) * q, .07 - q * q * 6, sin(a) * q, sin(a) * k, a, -cos(a) * k, .75), i % 4 === 1 ? 0xffb8c4 : 0xfff8ee]); }
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; P.push([leaf, at(cos(a) * .095, .012, sin(a) * .095, -PI / 2 + .35, 0, a)]); P.push([leaf, at(cos(a) * .095, .012, sin(a) * .095, PI / 2 + .35, 0, -a)]); }
      P.push([stem, at(0, -.05)], [tail, at(-.022, -.26, .012, 0, 0, -.12)], [tail, at(.022, -.26, .012, 0, 0, .12)]); return P; };
    const basket = () => { const P = [[pot, at()]]; for (let i = 0; i < 11; i++) { const a = i * 2.4, q = .065 * Math.sqrt(i / 11); P.push([K('rose'), at(cos(a) * q, .045, sin(a) * q, random() - .5, a, random() - .5, .65), i % 3 ? 0xffffff : 0xffb0c0]); } return P; };
    for (const m of cast) {
      if (m.ins === 'sagat') { item(m, one(K('sagat')), 'sagatL'); item(m, one(K('sagat')), 'sagatR'); }
      else if (m.ins === 'baladi') { item(m, one(K('drum')), 'drum'); item(m, one(K('beater')), 'beater'); }
      else if (m.ins) item(m, one(K(m.ins)), m.ins);
      if (m.role === 'bride' && m === cast[0]) item(m, bouquet(), 'bouquet');
      if (m.role === 'tahtib') item(m, one(K('stick')), 'stick');
      if (m.phone) item(m, one(K('phone')), 'phone');
      if (m.role === 'money') item(m, one(wad), 'wad');
      if (m.role === 'girl') item(m, basket(), 'basket');
      if (m.hat) item(m, one(K(m.hat)), 'hat');
    }
    const parts = items.flatMap(i => i.parts), geos = [...new Set(parts.map(p => p[0]))];
    batch = new THREE.BatchedMesh(parts.length, geos.reduce((s, g) => s + g.attributes.position.count, 0), geos.reduce((s, g) => s + g.index.count, 0), kit.own('batched')); batch.name = 'zaffa-held'; batch.frustumCulled = batch.perObjectFrustumCulled = batch.sortObjects = false; batch.castShadow = false; batch.receiveShadow = true;
    const ids = new Map(geos.map(g => [g, batch.addGeometry(g)])), white = new THREE.Color(0xffffff), tint = new THREE.Color();
    for (const it of items) it.ids = it.parts.map(([g, local, color]) => { const id = batch.addInstance(ids.get(g)); batch.setColorAt(id, color === undefined ? white : tint.set(color)); return [id, local]; });
    props.add(batch);
    for (const s of skirts) props.add(s.mesh);
    spawned = true;
  }
  // everything the first wedding needs, made a piece per frame: bodies' bones, the party, their clothes (the seated bride's too)
  async function prepare(pause) {
    if (spawned) return;
    const half = () => .5;
    for (const g of [...guestList(half, false), guestList(half, true)[0]]) { await folk.prebake(g.body, g.kid, pause); await pause(); }
    if (spawned) return;
    spawnAll(); await pause();
    for (const m of brides) await folk.make(m.p.body, [...m.p.worn].filter(g => g !== 'veil' && g !== 'bride').concat('bridesit').sort(), false, pause);
    while (await folk.dressNext(pause));
  }
  function paint(g, hex, rough) {
    const n = g.attributes.position.count, c = new THREE.Color(hex), C = new Float32Array(n * 3), A = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { C.set([c.r, c.g, c.b], i * 3); A.set([rough, 0, 0], i * 3); }
    g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aM', new THREE.BufferAttribute(A, 3)); return g;
  }
  function add(g) {
    const p = folk.spawn(g.body, { top: g.top, bot: g.bot, head: g.head, hair: g.hair, grey: g.grey, shoe: g.shoe, sh: g.sh, sw: g.sw, skin: g.skin, kid: g.kid, near: g.role === 'family' || g.role === 'film' ? 4.5 : g.role === 'band' || g.role === 'tahtib' ? 6.5 : 9 });
    for (const w of g.wear) p.wear(w);
    p.wear('grin'); p.wear('sing'); p.wear('mous');
    g.p = p; g.x = g.z = g.y = g.yaw = 0; g.mx = 0; cast.push(g);
  }

  const st = { phase: 'off', r: null, s: 0, t: 0, clock: 0, hold: false, circle: null, partyT: 0 };
  const by = role => cast.filter(m => m.role === role);

  // ---------- where everybody belongs
  const O = { x: 0, z: 0 };
  function marchSpot(m, r, s) { r.w(m.l, s + m.a, O); return { x: O.x, z: O.z, y: 0, yaw: r.yaw + m.face, clip: m.clip }; }
  function partySpot(m, r) {
    const tent = r.end === 'tent', T = r.a1 + 9.2, idx = cast.filter(q => q.role === m.role).indexOf(m);
    const at = (l, a, look, clip, y = 0) => { r.w(l, a, O); const x = O.x, z = O.z; r.w(look[0], look[1], O); return { x, z, y, yaw: atan2(O.x - x, O.z - z), clip }; };
    if (m.role === 'bride' || m.role === 'groom') { const c = decor.W.chairs[m.role === 'bride' ? 1 : 0]; return { x: c.x + sin(c.yaw) * .02, z: c.z + cos(c.yaw) * .02, y: c.y, yaw: c.yaw, clip: 'sit' }; }
    // the middle of the party and the arc of guests round it
    const cl = tent ? 0 : .8, ca = tent ? T - 3.6 : r.a1 - 1.2, face = [cl, ca];
    if (m.role === 'tanoura') return { ...at(cl, ca, [cl, ca - 2], 'tanoura2'), spin: true };
    if (m.role === 'tahtib') return at(cl + (idx ? .7 : -.7), ca - 2.6, [cl - (idx ? .7 : -.7), ca - 2.6], 'tahtib');
    if (m.role === 'band') { const i = idx, n = 7; const l = cl - 3.1 + .55 * (i % 2), a = ca - 3.2 + i * .85; return at(tent ? l : -3.1 + .55 * (i % 2), a, face, m.clip); }
    if (m.role === 'girl') return at(cl - 1 + idx, ca + 2.1, face, idx === 1 ? 'danceW' : 'clap');
    if (m.role === 'money') return at(cl + 1.4, ca - 1.2, face, 'notes');
    if (m.role === 'film') return at(tent ? [-2.2, 2.3, 3.2][idx] : [-2.2, -1.2, 1.6][idx], tent ? [T + .2, T + .6, T - 2][idx] : [r.a1 + 3.6, r.a1 - 4.5, r.a1 - 4.8][idx], [tent ? .3 : PAVE - .6, tent ? T + 3.6 : r.a1], 'filmS');
    const i = idx, k = i / 14, woman = !!m.woman, j = floor(i / 2) % 4;
    const ang = woman ? .25 + (i % 8) * .33 : -.25 - (i % 8) * .33, R = 2.9 + .55 * (i % 2);
    const l = cl + sin(ang) * min(R, 3.3), a = ca + cos(ang) * R * .95;
    return at(min(tent ? 3.3 : 5.8, l), a, face, ['clap', 'clapHi', 'zagh', 'cheer', woman ? 'danceW' : 'danceM', 'clapHi', 'clap', woman ? 'danceW' : 'danceM'][i % 8]);
  }
  // round the hero when he dances: the family closes a ring that is open towards the camera (c.a0), the couple across from it
  function ringSpot(m, i, n, c) {
    const a = c.a0 + PI * .3 + i / (n - 1) * PI * 1.4, R = 2.35 + .5 * (i % 2);
    const x = c.x + sin(a) * R, z = c.z + cos(a) * R;
    return { x, z, y: 0, yaw: atan2(c.x - x, c.z - z), clip: c.clip(m, i) };
  }
  // nobody stands, or walks, between him and the camera
  function clearView(m, c, dt) {
    const fx = sin(c.a0), fz = cos(c.a0), dx = m.x - c.x, dz = m.z - c.z, along = dx * fx + dz * fz, side = dx * fz - dz * fx;
    if (along > -.3 && along < 7.5) { const need = 1.35 + .33 * max(0, along); if (abs(side) < need) { const k = (side < 0 || side === 0 && m.l < 0 ? -1 : 1) * min(need - abs(side), 4 * dt); m.x += fz * k; m.z -= fx * k; } }
    const d = hypot(m.x - c.x, m.z - c.z); if (d < 1.5 && d > .01) { const k = min(1.5 - d, 4 * dt) / d; m.x += (m.x - c.x) * k; m.z += (m.z - c.z) * k; }
  }
  function setBride(covered) { const [a, b] = brides; a.p.vis = covered; b.p.vis = !covered; }
  function dress(sitting) { for (const m of brides) if (!!m.sitting !== sitting) { m.sitting = sitting; m.p.shed(sitting ? 'bride' : 'bridesit'); m.p.wear(sitting ? 'bridesit' : 'bride'); } }
  function mouth(m, f) { m.p.st[15] = (f === 'sing' ? 1 : 0) + (m.mous ? 2 : 0) + (f ? 0 : 4) + 8 * m.p.slot; }

  function start(r, opts = {}) {
    if (!spawned) spawnAll();
    for (const m of cast) m.p.vis = true; for (const c of convoy.list) c.gone = false;
    st.r = r; st.phase = 'gather'; st.s = r.a0; st.t = 0; st.hold = false; st.circle = null; st.partyT = 0;
    setBride(opts.bare ? false : opts.covered !== undefined ? opts.covered : random() < .65); dress(false);
    closure.close(r); decor.build(r); st.fixed = closure.circles.length;
    closure.circles.push(...decor.W.circles); closure.boxes.push(...decor.W.boxes); closure.floors.push(...decor.W.floors); st.fixed = closure.circles.length;
    convoy.build(); folk.group.visible = false; props.visible = false; convoy.list.forEach(c => c.car.visible = false);
  }
  function appear() {
    const r = st.r; st.phase = 'march'; st.t = 0; folk.group.visible = true; props.visible = true; convoy.list.forEach(c => c.car.visible = true);
    for (const m of cast) { if (m.role === 'rider') continue; const q = marchSpot(m, r, st.s); Object.assign(m, { x: q.x, z: q.z, y: 0, yaw: q.yaw, moving: 0 }); m.p.play(q.clip, m.phase || 0, 1, 0); }
  }
  function leave(seen) {
    if (st.phase === 'off' || st.phase === 'leave') return;
    if (st.phase === 'gather' || st.phase === 'failed') return stop();
    const r = st.r; st.phase = 'leave'; st.t = 0; st.hold = false; st.circle = null; st.seen = seen; dress(false); fx.set([], []);
    for (const m of cast) {
      if (!m.p.vis || m.role === 'rider') continue;
      const q = r.local(m.x, m.z), door = r.end === 'hall' && abs(q.a - r.a1) < 16;
      r.w(door ? PAVE + .9 : (q.l < 0 ? -1 : 1) * (PAVE + 1.4), door ? r.a1 + (random() - .5) * .8 : q.a + (random() - .5) * 5, O);
      m.tx = O.x; m.tz = O.z; m.wait = random() * 1.8; m.hy = m.p.hy = 0;
    }
    for (const c of convoy.list) c.gone = false;
  }
  function leaving(dt) {
    const r = st.r, seen = st.seen; let left = 0;
    for (const m of cast) {
      if (!m.p.vis || m.role === 'rider') continue;
      const dx = m.tx - m.x, dz = m.tz - m.z, d = hypot(dx, dz);
      if (d < .2 || st.t > .4 && !seen(m.x, m.z)) { m.p.vis = false; continue; }
      left++; if (st.t < m.wait) continue;
      const v = min(1.5, d / dt); m.x += dx / d * v * dt; m.z += dz / d * v * dt; m.y -= m.y * min(1, dt * 3); turn(m, atan2(dx, dz), dt, 7);
      m.p.play(m.role === 'bride' ? 'bride' : m.role === 'groom' ? 'groom' : 'walkclap', null, v / WALK_V);
    }
    // the cars wait for the road to empty, then drive on (or back away from the tent)
    const dir = r.end === 'tent' ? -1 : 1, go = left === 0 || st.t > 9;
    // (a car still in the picture stops at the end of the street and waits there to be out of it)
    let cars = 0; convoy.list.forEach((c, i) => { if (c.gone) return; const q = r.local(c.x, c.z); if (!seen(c.x, c.z, CAR_R, .8) && st.t > .4 || st.t > HOLD) { c.gone = true; return; } cars++;
      // each has its own place to wait at (the one leading furthest on), and none of them drives into him
      const stop = dir > 0 ? r.hi + 8 - i * 6.6 : r.lo - 8 + (convoy.list.length - 1 - i) * 6.6, him = r.local(ctx.st.x, ctx.st.z), ahead = (him.a - q.a) * dir;
      const lead = convoy.list[i - dir], room = !lead || lead.gone || (r.local(lead.x, lead.z).a - q.a) * dir > 6.4;   // and a car's length behind the one in front
      const v = go && room && (stop - q.a) * dir > 0 && !(abs(him.l - q.l) < 1.8 && ahead > 0 && ahead < 5) ? 3 : 0; convoy.place(c, c.x + sin(r.yaw) * dir * v * dt, c.z + cos(r.yaw) * dir * v * dt, r.yaw, v * dir, dt); });
    // the tent, arches and barriers go only when none of them is in the picture
    return left === 0 && cars === 0 && (st.t > HOLD || st.t > 3 && !decor.W.marks.some(k => seen(k.x, k.z, k.r, k.y)));
  }
  function stop() {
    st.phase = 'off'; folk.group.visible = false; props.visible = false; convoy.list.forEach(c => c.car.visible = false); decor.clear(); convoy.clear(); fx.reset(); closure.open(); undyn();
  }
  function undyn() { const D = city.parts.cars?.dynamic; if (D) for (let i = D.length; i--;) if (D[i].zaffa) D.splice(i, 1); }

  function move(m, q, dt, speed) {
    const dx = q.x - m.x, dz = q.z - m.z, d = hypot(dx, dz), far = d > (m.moving ? .06 : .3);
    if (far) {
      const v = min(speed, d / max(dt, .001)); m.x += dx / d * v * dt; m.z += dz / d * v * dt; turn(m, atan2(dx, dz), dt, 7); m.moving = 1;
      m.p.play(m.role === 'bride' ? 'bride' : m.role === 'groom' ? 'groom' : m.ins ? m.clip : m.role === 'family' ? (m.woman ? 'wdance' : 'wup') : m.role === 'girl' ? 'flowers' : 'walkclap', null, max(.9, v / WALK_V));
    } else { m.moving = 0; m.x += dx * min(1, dt * 3); m.z += dz * min(1, dt * 3); turn(m, q.yaw, dt, 5); m.p.play(q.clip, null, 1); }
    m.y += (q.y - m.y) * min(1, dt * 4);
    return far;
  }
  function turn(m, to, dt, k) { let d = to - m.yaw; d = atan2(sin(d), cos(d)); m.yaw += d * min(1, dt * k); }

  // ---------- one step
  let beatN = -1;
  function update(step, ask) {
    if (st.phase === 'off') return;
    if ((st.acc = (st.acc || 0) + step) < 1 / 65) return;
    const dt = st.acc; st.acc = 0;
    st.t += dt; st.clock += dt;
    if (st.phase === 'leave') return leaving(dt);
    const r = st.r;
    if (st.phase === 'gather') { if (!st.warming && closure.clear() && (!ask || ask())) appear(); else if (st.t > 90) { st.phase = 'failed'; } return; }
    if (st.phase === 'failed') return;
    if (st.phase === 'march' && !st.hold && !st.circle) { st.s = min(r.a1, st.s + SPEED * dt); if (st.s >= r.a1) { st.phase = 'arrive'; st.t = 0; } }
    const family = cast.filter(m => m.role === 'family' || m.role === 'girl' || m.role === 'bride' && m.p.vis || m.role === 'groom');
    // the couple go to the middle of the arc: a little to either side of him, so he does not hide them
    let ring = family;
    if (st.circle) { const two = family.filter(m => m.role === 'bride' || m.role === 'groom'), rest = family.filter(m => !two.includes(m)), mid = floor(rest.length / 2); ring = rest.slice(); ring.splice(mid + 2, 0, two[1]); ring.splice(mid - 2, 0, two[0]); }
    let walking = 0;
    for (const m of cast) {
      if (m.role === 'bride' && !m.p.vis) { const o = brides.find(b => b !== m); m.x = o.x; m.z = o.z; m.y = o.y; m.yaw = o.yaw; continue; }
      if (m.role === 'rider') { const b = convoy.list.find(c => c.bike && !c.gone); m.p.vis = !!b; if (b) { m.x = b.x - sin(b.yaw) * .18; m.z = b.z - cos(b.yaw) * .18; m.y = .2; m.yaw = b.yaw; m.p.play('ride'); } continue; }
      let q = st.phase === 'march' ? marchSpot(m, r, st.s) : partySpot(m, r);
      if (st.circle) { const i = ring.indexOf(m); if (i >= 0) q = ringSpot(m, i, ring.length, st.circle); }
      // while the procession is stopped (the road is blocked, or a dance) they stay in place and keep celebrating
      if (st.phase === 'march' && st.hold && !st.circle && m.role === 'family') q.clip = m.woman ? (cast.indexOf(m) % 3 ? 'clap' : 'zagh') : (cast.indexOf(m) % 3 ? 'clapHi' : 'cheer');
      if (st.phase === 'march' && (st.hold || st.circle)) { if (m.clip === 'walkclap' && m.role !== 'family') q.clip = 'clap'; if (m.role === 'bride') q.clip = 'stand_bride'; if (m.role === 'groom') q.clip = 'stand_groom'; if (m.clip === 'film') q.clip = 'filmS'; }
      if (st.phase === 'march' && !st.circle && !st.hold) {
        const d = hypot(q.x - m.x, q.z - m.z);
        if (d < .25) { m.x = q.x; m.z = q.z; turn(m, q.yaw, dt, 4); m.moving = 0; m.p.play(q.clip, null, 1); } else move(m, q, dt, 1.5);
      } else if (move(m, q, dt, st.phase === 'arrive' || st.circle ? 1.25 : .8)) walking++;
      if (st.circle) clearView(m, st.circle, dt);
      if (q.spin && !m.moving) m.spin = (m.spin || 0) + dt * 3.6;
      if (m.role === 'tanoura' && !m.moving) { m.spin = (m.spin ?? 0) + dt * (q.spin ? 0 : 3); m.yaw = r.yaw + m.spin; }
    }
    // faces and eyes: mouths open to sing, everybody else smiling; heads turned to the couple; the two to each other
    { const bride = brides[0].p.vis ? brides[0] : brides[1], groom = cast[1], cx = (bride.x + groom.x) / 2, cz = (bride.z + groom.z) / 2;
      for (const m of cast) {
        const c = m.p.clip, b = floor(st.clock / BEAT / 4);
        mouth(m, m.ins === 'mizmar' || m.ins === 'trumpet' ? null : c === 'zagh' || c === 'wzagh' || (m.role === 'family' && (b * 7 + cast.indexOf(m) * 13) % 9 < 2) ? 'sing' : 'grin');
        let hy = 0, hp = 0;
        if (m === bride || m === groom || m.role === 'bride') { const o = m === groom ? bride : groom, turnTo = (floor(st.clock / 3.5) % 3); if (turnTo === 0) hy = atan2(o.x - m.x, o.z - m.z) - m.yaw; else if (turnTo === 1) hy = sin(st.clock * .9) * .5 + (m === groom ? -.3 : .3); }
        else if (m.role === 'family' || m.role === 'girl' || m.role === 'money') hy = atan2(cx - m.x, cz - m.z) - m.yaw;
        else if (m.role === 'band') hy = sin(st.clock * 1.3 + m.a * 2) * .35;
        hy = atan2(sin(hy), cos(hy)); hy = max(-1, min(1, hy)); m.hy = (m.hy || 0) + (hy - (m.hy || 0)) * min(1, dt * 5); m.p.hy = m.hy; m.p.hp = m.role === 'family' && c === 'cheer' ? -.15 : hp;
      } }
    if (st.phase === 'arrive' && (walking === 0 || st.t > 14)) { st.phase = 'party'; st.t = 0; }
    if (st.phase === 'party') { st.partyT += dt; if (!brides[0].sitting && st.t > .2) dress(true); }
    // convoy: the wedding car and the others follow the band at a car's pace
    const cs = min(st.s, r.a1 - 2);
    convoy.list.forEach((c, i) => { r.w(i ? (i % 2 ? .35 : -.3) : 0, cs - 13.5 - i * 6.6, O); convoy.place(c, O.x, O.z, r.yaw, st.phase === 'march' && !st.hold && !st.circle ? SPEED : 0, dt); });
    // beats: notes and petals
    const beat = floor(st.clock / BEAT);
    if (beat !== beatN) {
      beatN = beat;
      for (const m of cast) {
        if (m.role === 'money' && m.p.clip === 'notes') for (let i = 0; i < 2; i++) fx.note(m.x + sin(m.yaw) * .35, 1.35, m.z + cos(m.yaw) * .35, m.yaw);
        if (m.role === 'girl' && beat % 3 === cast.indexOf(m) % 3) for (let i = 0; i < 3; i++) fx.petal(m.x + sin(m.yaw) * .3, 1.0 * m.sh, m.z + cos(m.yaw) * .3, sin(m.yaw), 1.3, cos(m.yaw));
      }
      // the guests change what they do every few bars
      if (beat % 16 === 0 && st.phase === 'march') for (const m of by('family')) { if (m.moving) continue; const pool = m.woman ? ['walkclap', 'walkclap', 'wzagh', 'wdance', 'wdance', 'wup'] : ['walkclap', 'walkclap', 'wdance', 'wup', 'wdance']; m.clip = pool[floor(random() * pool.length)]; }
      if (beat % 24 === 0) { const g = by('groom')[0]; g.clip = g.clip === 'groom' ? 'groomwave' : 'groom'; }
      if (beat % 24 === 12) for (const m of brides) m.clip = m.clip === 'bride' ? 'bridewave' : 'bride';
      if (beat % 8 === 0) for (const c of convoy.list) if (random() < .35) ctx.snd?.('honk', { x: c.x, z: c.z, g: .35, delay: random() * .8 });
    }
    // fountains and coloured smoke
    { const F = [], K = [];
      const fnt = (l, a) => { r.w(l, a, O); F.push({ x: O.x, y: 0, z: O.z }); };
      if (st.phase === 'march') { const k = floor((st.s - r.a0) / 7); if ((st.s - r.a0) % 7 < 4.5) { fnt(-3.6, r.a0 + k * 7 + 9); fnt(3.6, r.a0 + k * 7 + 9); }
        if (st.clock % 14 < 6) [[-3.4, -5, 0xff5a7a], [3.4, -5, 0x49c46a], [-3.4, 11, 0xffc83c], [3.4, 11, 0x5aa8ff]].forEach(([l, a, color]) => { r.w(l, st.s + a, O); K.push({ x: O.x, y: 1.9, z: O.z, color }); }); }
      else if (st.phase === 'party' && st.t % 16 < 8) { const a = r.end === 'tent' ? r.a1 + 3.6 : r.a1; fnt(-2.6, a); fnt(2.6, a); }
      if (F.length !== st.nf) { st.nf = F.length; fx.set(F, K); } else fx.set(F, K); }
  }

  // ---------- place bodies and what they hold (once a frame)
  const VF = new THREE.Frustum(), BALL = new THREE.Sphere();
  const M = new THREE.Matrix4(), L = new THREE.Matrix4(), L2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), W = new THREE.Vector3(), D = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1), SC = new THREE.Vector3();
  const FWD = new THREE.Vector3(0, 0, 1);
  const local = (m, x, y, z, q) => { M.compose(V.set(m.x, m.y, m.z), Q.setFromAxisAngle(UP, m.yaw), SC.set(m.p.sw, m.p.sh, m.p.sw)); return M.multiply(L.compose(W.set(x, y, z), q, ONE)); };
  const flat = new THREE.Quaternion(), turned = new THREE.Quaternion().setFromAxisAngle(UP, PI / 2), tablaQ = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(-.66, .12, .74).normalize()), mizQ = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(0, .82, -.57).normalize()), q2 = new THREE.Quaternion();
  function draw(dt, night, cam) {
    if (st.phase === 'off' || st.phase === 'gather' || st.phase === 'failed') return;
    if (st.phase === 'leave') for (const c of convoy.list) if (c.bike) { const m = cast.find(q => q.role === 'rider'); m.p.vis = !c.gone; m.x = c.x - sin(c.yaw) * .18; m.z = c.z - cos(c.yaw) * .18; }
    cam?.updateMatrixWorld();   // cull with this frame's camera, not the last one drawn
    folk.update(dt, st.clock, cam);
    // everybody keeps the beat: clips run from one clock (those hurrying to their places keep their own)
    for (const m of cast) { const p = m.p; p.x = m.x; p.y = m.y; p.z = m.z; p.yaw = m.yaw; if (p.rate <= 1.01) folk.sync(p, st.clock + (m.phase || 0) * 2); }
    for (const it of items) {
      const m = it.who, o = it; o.visible = m.p.vis;
      if (it.place === 'bouquet') o.visible = brides[0].p.vis || brides[1].p.vis;
      for (const [id] of it.ids) batch.setVisibleAt(id, o.visible);
      if (!o.visible) continue;
      if (it.place === 'hat') { const h = folk.headInfo(m.p); folk.boneWorld(m.p, 'head', M); o.matrix.multiplyMatrices(M, L.makeTranslation(h.rest[0], h.top - .028, h.rest[2] + .004)); }
      else if (it.place === 'tabla') o.matrix.copy(local(m, .25, 1.075, .02, tablaQ));
      else if (it.place === 'drum') o.matrix.copy(local(m, 0, .99, .37, turned));
      else if (it.place === 'trumpet') { folk.boneWorld(m.p, 'head', M); const h = folk.headInfo(m.p); V.set(0, h.eye - .078, h.rest[2] + .1).applyMatrix4(M); folk.joint(m.p, 'wrist.R', W, 'finger3-1.R', .8); D.copy(W).sub(V).normalize(); o.matrix.compose(V, q2.setFromUnitVectors(FWD, D), ONE); }
      else if (it.place === 'bouquet') { const w = brides[0].p.vis ? brides[0] : brides[1]; folk.joint(w.p, 'wrist.L', V, 'finger3-1.L', .8); o.matrix.compose(V.setY(V.y + .06), q2.setFromAxisAngle(UP, w.yaw), ONE); }
      else if (it.place === 'beater') { folk.joint(m.p, 'wrist.R', V, 'finger3-1.R', .7); W.copy(V); D.set(cos(m.yaw) * .95, .1, -sin(m.yaw) * .95).normalize(); o.matrix.compose(W.addScaledVector(D, -.08), q2.setFromUnitVectors(UP, D), ONE); }
      else if (it.place === 'mizmar') { folk.boneWorld(m.p, 'head', M); const h = folk.headInfo(m.p); V.set(0, h.eye - .075, h.rest[2] + .085).applyMatrix4(M); folk.joint(m.p, 'wrist.R', W, 'finger3-1.R', .8); D.copy(V).sub(W).normalize(); D.y = max(D.y, .55); D.normalize(); o.matrix.compose(W.copy(V).addScaledVector(D, -.395), q2.setFromUnitVectors(UP, D), ONE); }
      else if (it.place === 'duff') { folk.joint(m.p, 'wrist.L', V, 'finger3-1.L', .5); q2.setFromAxisAngle(UP, m.yaw); D.set(-cos(m.yaw), 0, sin(m.yaw)); o.matrix.compose(V.addScaledVector(D, .15), q2, ONE); }
      else if (it.place === 'sagatL' || it.place === 'sagatR') { const s = it.place.slice(-1); folk.joint(m.p, 'wrist.' + s, V, 'finger3-1.' + s, 1); o.matrix.compose(V, q2.setFromAxisAngle(UP, m.yaw), ONE); }
      else if (it.place === 'stick') { folk.joint(m.p, 'wrist.R', V, 'finger3-1.R', .8); const th = TAU * (m.p.fr / m.p.n) * (m.phase ? -1 : 1) + (m.phase || 0) * TAU; D.set(cos(th) * .85, .25 + .35 * sin(th), .55 * sin(th) + .25).normalize().applyAxisAngle(UP, m.yaw); o.matrix.compose(V.addScaledVector(D, -.18), q2.setFromUnitVectors(UP, D), ONE); }
      else if (it.place === 'phone') { folk.joint(m.p, 'wrist.R', V, 'finger3-1.R', .6); folk.joint(m.p, 'wrist.L', W, 'finger3-1.L', .6); o.matrix.compose(V.add(W).multiplyScalar(.5).setY(V.y + .035), q2.setFromAxisAngle(UP, m.yaw), ONE); }
      else if (it.place === 'wad') { folk.joint(m.p, 'wrist.L', V, 'finger3-1.L', .9); o.matrix.compose(V, q2.setFromAxisAngle(UP, m.yaw), ONE); }
      else if (it.place === 'basket') { folk.joint(m.p, 'wrist.L', V, 'finger3-1.L', .8); o.matrix.compose(V, q2.setFromAxisAngle(UP, m.yaw), SC.set(.9, .9, .9)); }
      for (const [id, part] of it.ids) batch.setMatrixAt(id, L2.multiplyMatrices(o.matrix, part));
    }
    if (cam) { folk.tidy(cam); VF.setFromProjectionMatrix(L2.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const c of convoy.list) c.car.visible = !c.gone && VF.intersectsSphere(BALL.set(V.set(c.x, .8, c.z), CAR_R)); }
    // the tannoura: fuller the longer he turns; at the party the upper skirt goes up over his head
    const tn = by('tanoura')[0], run = st.circle ? 1 : sm(0, 3, st.t), phase = st.clock * 3.2, lift = st.phase === 'party' ? sm(5, 8, st.t % 22) * sm(17, 14, st.t % 22) : 0;
    const flare = (tn.moving ? .25 : .9 + .1 * sin(st.clock * .8)) * (st.phase === 'march' ? max(.25, run) : run * .75 + .25), waist = 1.04 * tn.p.sh;
    for (const s of skirts) s.mesh.visible = tn.p.vis;
    if (tn.p.vis && (st.odd = !st.odd)) { skirts[0].shape(flare, phase, waist - .02, 0, .02); skirts[1].shape(flare * .92, phase + 1.7, waist + .0, 0, .03); skirts[2].shape(min(1, flare * 1.05), phase + 3, waist + .025, lift, .02); }
    for (const s of skirts) { s.mesh.position.set(tn.x, tn.y, tn.z); s.mesh.rotation.y = tn.yaw; }
  }
  /** for collision: everybody, and the cars */
  function solids() {
    if (st.phase === 'off' || st.phase === 'gather' || st.phase === 'failed') return;
    closure.circles.length = st.fixed;
    for (const m of cast) if (m.p.vis && m.role !== 'rider') closure.circles.push({ x: m.x, z: m.z, r: .26 });
    undyn(); const D = city.parts.cars?.dynamic; if (D) for (const c of convoy.list) if (!c.gone) D.push(c.dyn);
    // two points that traffic (or another feature's vehicle) would brake for, before and behind the party
    const r = st.r; if (!st.guard) st.guard = [0, 1, 2, 3].map(() => ({ x: 1e5, z: 1e5, r: .9, y: 0, vx: 0, vz: 0 }));
    [[-1.7, -30], [1.7, -30], [-1.7, 13], [1.7, 13]].forEach(([l, a], i) => r.w(l, min(r.hi - .9, max(r.lo + .9, st.s + a)), st.guard[i])); closure.guard(st.guard);
  }
  return { st, cast, items, prepare, start, stop, leave, update, draw, solids, appear, setBride, props, skirts };
}
