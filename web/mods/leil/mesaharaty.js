// Al-Mesaharaty: from two in the morning till shortly before fajr he walks the pavements with his tabla baladi and stick, in a
// straight galabeya, a boy with a lantern beside him. He beats the drum, stops to call, and shutters open and lights come on
// as people wake. He moves, so his place on the map moves with him. The glowing spot waits for him: standing on it brings the
// clock to suhoor. No sound of its own yet: give `sounds.drum` a list of files once the owner has picked.
// make(ctx, clock) -> { set, step, draw, key, reset, places, solids, sounds }
import * as THREE from 'three';
import { loadModel, canvasTex, seeded, warm } from '../../parts/ramadan/cannon-lib.js';
import { makeTroupe } from '../../parts/ramadan/mesaharaty-troupe.js';

const { sin, cos, PI, min, max, abs, hypot, floor, atan2, exp } = Math, TAU = PI * 2;
const sm = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const FROM = 2, TILL = 5;                          // (fajr is at 5.3)
// up the east pavement of the main street, round into the old market alley and back. [x, z, side to call to: yaw]
const ROUTE = [[8.1, -12], [8.2, -16, PI / 2], [8.2, -24, PI / 2], [7.8, -32, PI / 2], [7.8, -36], [8.4, -41], [20, -41, 0], [34, -41, PI], [48, -41, 0], [58, -41, PI]];
const WAIT = { x: 7.6, z: -10 };
const CALLS = [
  ['اصحى يا نايم، وحّد الدايم', 'Wake, you who sleep, and declare the One who is eternal'],
  ['سحورك يا صايم', 'Your suhoor, you who are fasting'],
  ['اصحى يا نايم وحّد الرزّاق، رمضان كريم', 'Wake, sleeper, praise the Provider. Ramadan is generous'],
  ['قوموا اتسحّروا، دا الفجر قرّب', 'Get up and eat, dawn is near'],
  ['وقول نويت بكرة إن حييت', 'And say: tomorrow, if I live, I intend to fast']];
const BEATS = [0, .17, .27, .5, .67, .77, .88];    // dum ... tak-tak, within two paces

export async function make(ctx, clock) {
  const { S, st, city, cam } = ctx;
  const T = globalThis.KH_TOWN, [{ makeSpot }, { pose, gait, cadence }] = await Promise.all([import('../quests/spot.js'), import('../../anim.js')]);
  const floorAt = (x, z) => city.floor(x, z, 1);
  let on = false, built = null, building = null;
  const places = [{ id: 'mesaharaty', en: 'Al-Mesaharaty', ar: 'المسحراتي', x: ROUTE[0][0], z: ROUTE[0][1], note: 'Ramadan only. He walks from 2:00 till fajr to wake people for suhoor. Stand on the glowing spot to wait for him.' }];
  const solids = { boxes: [], circles: [] }, sounds = { drum: null }, state = { x: ROUTE[0][0], z: ROUTE[0][1], seg: 0, dir: 1, stop: 0, out: false, woken: 0, calls: 0 };

  let cap = null, capT = 0;
  if (!ctx.TEST) {
    cap = document.createElement('div'); cap.style.cssText = 'position:fixed;left:50%;bottom:168px;transform:translateX(-50%);z-index:1;pointer-events:none;background:#0c1e2ae8;border:1px solid #ffffff1c;border-radius:12px;padding:8px 18px;color:#fff;text-align:center;opacity:0;transition:opacity .3s;max-width:88vw';
    cap.innerHTML = '<b lang="ar" style="display:block;font-size:19px;direction:rtl"></b><span style="font-size:13px;color:#bfe9df"></span>'; document.body.append(cap);
  }
  const say = (ar, en, s = 4) => { if (!cap) return; cap.firstChild.textContent = ar; cap.lastChild.textContent = en; cap.style.opacity = 1; capT = s; };

  // ---------- movements
  const at = (s, tx, ty, tz, c = .3, ey = -1) => ({ [s + 'ik']: 1, [s + 'tx']: tx, [s + 'ty']: ty, [s + 'tz']: tz, [s + 'c']: c, [s + 'ey']: ey });
  const stand = (o = {}) => pose({ h: .972, Lc: .2, Rc: .2, Lfx: .12, Rfx: .12, Lfz: .05, Rfz: -.04, Lfy: .15, Rfy: .19, sp: .02, np: .01, ...o });
  const lift = u => { let d = 1; for (const b of BEATS) d = min(d, abs(((u - b + 1.5) % 1) - .5)); return sm(0, .065, d); };
  const hold = at('L', .27, 1.075, .25, .7, -.9), strike = k => at('R', .15 + .06 * k, 1.19 + .15 * k, .30, .92, -.8);
  const GAIT = .8, WALK = { n: 64, dur: 2 / cadence(GAIT), v: GAIT };
  const MAN = {
    walk: { ...WALK, f: u => Object.assign(gait((u * 2) % 1, GAIT), { ...hold, ...strike(lift(u)), sp: .03, np: -.02, ny: .18 * sin(TAU * u) }) },
    beat: { n: 64, dur: WALK.dur, f: u => stand({ hx: .02 * sin(TAU * u * 2), ...hold, ...strike(lift(u)), np: .03, sr: .02 * sin(TAU * u * 2) }) },
    call: { n: 48, dur: 4, f: u => { const k = sm(0, .2, u) * sm(1, .75, u), s = sin(TAU * u * 3); return stand({ h: .975, sp: -.09 * k, np: -.3 * k + .02 * s * k, ny: .25 * sin(TAU * u), Lfx: .15, Rfx: .15, ...hold, ...at('R', .2 + .1 * k, 1.2 + .34 * k + .02 * s, .30 - .06 * k, .92, -.6) }); } },
  };
  const kidArm = { Rux: .3, Ruy: -.72, Ruz: .55, Rlx: .1, Rly: .12, Rlz: 1, Rc: .95 }, kidHang = { Lux: .22, Luy: -1, Luz: 0, Llx: .08, Lly: -1, Llz: .18 };
  const BOY = {
    walk: { n: 30, dur: 1 / cadence(1.05), v: 1.05, f: u => Object.assign(gait(u, 1.05), { ...kidArm, Lc: .2, ny: .2 * sin(TAU * u) }) },
    stand: { n: 36, dur: 4, f: u => stand({ h: .975 + .003 * sin(TAU * u), hx: .02 * sin(TAU * u), np: -.18, ny: .4 * sin(TAU * u), ...kidArm, ...kidHang }) },
  };

  // ---------- shutters that open: a lit room behind, a sleeper's head at the sill
  function windowKit(group, leaf) {
    const rnd = seeded(301);
    const rooms = [0, 1, 2].map(k => canvasTex(256, 320, (g, w, h) => { const q = g.createRadialGradient(w * (.3 + .2 * k), h * .25, 10, w / 2, h / 2, h * .8); q.addColorStop(0, '#ffe2a6'); q.addColorStop(.45, k === 1 ? '#e79a4a' : '#d98a3a'); q.addColorStop(1, '#4a2410'); g.fillStyle = q; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,240,200,.9)'; g.beginPath(); g.arc(w * (.3 + .2 * k), 40, 12, 0, TAU); g.fill();
      for (const s of [0, 1]) { g.save(); if (s) { g.translate(w, 0); g.scale(-1, 1); } for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(${[150, 60, 140][k]},${[50, 90, 60][k]},${[40, 70, 110][k]},${.55 - i * .06})`; g.beginPath(); g.moveTo(i * 9, 0); g.quadraticCurveTo(i * 9 + 18, h * .5, i * 7 + 4, h); g.lineTo(i * 9 - 8, h); g.lineTo(i * 9 - 8, 0); g.fill(); } g.restore(); }
      // someone just up, leaning to look out
      g.fillStyle = '#2a140c'; const cx = w * (.62 - .12 * k); g.beginPath(); g.ellipse(cx, h * .58, 34, 40, .12, 0, TAU); g.fill(); g.beginPath(); g.moveTo(cx - 78, h); g.quadraticCurveTo(cx - 62, h * .68, cx - 14, h * .68); g.quadraticCurveTo(cx + 62, h * .68, cx + 80, h); g.fill(); }, { repeat: false }));
    const halo = canvasTex(128, 128, g => { const q = g.createRadialGradient(64, 64, 8, 64, 64, 64); q.addColorStop(0, 'rgba(255,180,90,.55)'); q.addColorStop(1, 'rgba(255,140,50,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }, { repeat: false });
    const stone = new THREE.MeshStandardMaterial({ color: 0xbfa888, roughness: .9 }), dark = new THREE.MeshStandardMaterial({ color: 0x241a14, roughness: .9 });
    const box = (w, h, d, x, y, z, m = stone) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = false; b.receiveShadow = true; return b; };
    return (x, y, z, yaw) => {
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw; group.add(g);
      const roomMat = new THREE.MeshBasicMaterial({ map: rooms[floor(rnd() * 3)], color: 0x000000, toneMapped: false }); const room = new THREE.Mesh(new THREE.PlaneGeometry(.86, 1.14), roomMat); room.position.set(0, .58, .028); g.add(room);
      g.add(box(1.14, .1, .2, 0, -.04, .08), box(1.08, .12, .12, 0, 1.22, .04), box(.1, 1.18, .09, -.48, .58, .03), box(.1, 1.18, .09, .48, .58, .03), box(.035, 1.14, .03, 0, .58, .045, dark));
      for (let i = 0; i < 5; i++) g.add(box(.018, .34, .018, -.34 + .17 * i, .18, .15, dark)); g.add(box(.86, .03, .03, 0, .36, .15, dark));
      const shutters = [-1, 1].map(s => { const h = new THREE.Group(); h.position.set(s * .43, 0, .09); const m = leaf.clone(); m.scale.x = 1.0; m.rotation.y = s < 0 ? 0 : PI; if (s > 0) m.scale.z = -1; h.add(m); g.add(h); return h; });
      const h = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.8), new THREE.MeshBasicMaterial({ map: halo, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); h.position.set(0, .55, .2); h.renderOrder = 4; g.add(h);
      return { x, y, z, g, roomMat, shutters, halo: h.material, k: 0, wake: -1 };
    };
  }
  // flat pieces of wall well above head height. The city frees its mesh data once it is on the graphics card, so the walls
  // are felt for in the buildings' collision boxes instead.
  function findWalls() {
    const boxes = city.parts.buildings?.colliders || city.boxes;
    return { probe(x, y, z, dx, dz) {
      let best = 99; const ax = abs(dx) > abs(dz), s = sin(ax ? dx : dz) > 0 ? 1 : -1;
      for (const b of boxes) { if (y < b.y0 || y > b.y1) continue; if (ax ? z < b.z0 || z > b.z1 : x < b.x0 || x > b.x1) continue;
        const t = ax ? ((s > 0 ? b.x0 : b.x1) - x) * s : ((s > 0 ? b.z0 : b.z1) - z) * s; if (t > 0 && t < best) best = t; }
      return best; } };
  }

  async function build() {
    const url = n => `/web/parts/ramadan/mesaharaty-${n}.glb`;
    const [drum, stick, lantern, leaf] = await Promise.all(['drum', 'stick', 'fanous', 'shutter'].map(n => loadModel(url(n), { shadow: n !== 'shutter' })));
    const group = new THREE.Group(); group.name = 'mesaharaty'; group.visible = false; S.add(group);
    const P = city.parts.people;
    const troupe = await makeTroupe(group, P.assets, [
      { arch: 'man_gala', clips: MAN, top: 0x8e9bb0, head: 0xf2eee2, shoe: 0x8a6a48, skin: .82, sh: 1.0, sw: 1.04, grey: .55 },
      { arch: 'teen', clips: BOY, kid: true, top: 0xd9cfae, bot: 0x3a4458, head: 0xb04434, hair: 0x2a1c12, shoe: 0x6a4a30, skin: .95, sh: .68, sw: .72 }]);
    const [man, boy] = troupe.list;
    // the drum at his left front, its head tipped up towards the stick
    const C = new THREE.Vector3(.12, 1.02, .27), N = new THREE.Vector3(-.45, .7, .55).normalize(), head = C.clone().addScaledVector(N, .076);
    const drumW = new THREE.Group(); drum.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), N); drum.position.copy(C); drumW.add(drum);
    const leather = new THREE.MeshStandardMaterial({ color: 0x3a2415, roughness: .65 });
    const curve = new THREE.CatmullRomCurve3([[.27, 1.11, .28], [.15, 1.26, .17], [.0, 1.37, .15], [-.11, 1.455, .03], [-.11, 1.36, -.13], [.03, 1.16, -.16], [.19, 1.02, -.04], [.22, .96, .16]].map(p => new THREE.Vector3(...p)));
    const strap = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, .013, 8), leather); strap.castShadow = true; drumW.add(strap);
    const stickW = new THREE.Group(); stickW.add(stick); group.add(drumW, stickW);
    // the boy's lantern, its own light, and the pool it throws on the paving
    const lanternW = new THREE.Group(); lantern.position.y = 0; lanternW.add(lantern); group.add(lanternW);
    const dot = canvasTex(128, 128, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,205,130,1)'); q.addColorStop(.3, 'rgba(255,160,70,.42)'); q.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }, { repeat: false });
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .55 })); glow.scale.setScalar(.75); glow.position.y = -.2; lanternW.add(glow);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .3, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); pool.renderOrder = 4; group.add(pool);
    // the windows: at each place he calls, up to three flat bits of wall on the side he turns to
    const mk = windowKit(group, leaf), stops = ROUTE.filter(r => r[2] !== undefined && r[0] < 10), W = findWalls(), windows = [];
    for (const [x, z, yaw] of stops) {
      const dx = sin(yaw), dz = cos(yaw), along = [dz, -dx]; let got = 0;
      for (const off of [0, 2.2, -2.2, 3.8, -3.8]) { for (const y of [4.95, 5.4, 8.2]) {
        if (got >= 2) break; const px = x + along[0] * off, pz = z + along[1] * off, d = W.probe(px, y + .5, pz, dx, dz); if (d > 12 || d < .5) continue;
        let flat = true, front = d; for (const [a, b] of [[-.55, 0], [.55, 0], [-.55, 1.2], [.55, 1.2], [0, 1.2], [0, 0]]) { const e = W.probe(px + along[0] * a, y + b, pz + along[1] * a, dx, dz); if (abs(e - d) > .14) { flat = false; break; } front = min(front, e); }
        if (!flat) continue; const w = mk(px + dx * (front - .012), y, pz + dz * (front - .012), yaw + PI); w.stop = [x, z]; windows.push(w); got++; break; } }
    }
    const spot = makeSpot(S, { x: WAIT.x, y: floorAt(WAIT.x, WAIT.z), z: WAIT.z, r: .6, color: 0xffb648 }); spot.mesh.visible = false;
    await warm(ctx, group);
    return { group, troupe, man, boy, drumW, stickW, lanternW, pool, windows, spot, head, N };
  }

  // ---------- the drum's voice, when there is one to give it
  let banks = null;
  function hit(i, d) {
    if (!sounds.drum || d > 45) return; banks ||= sounds.drum.map(u => new Audio(u));
    const a = banks[(i === 0 || i === 3 ? 0 : 1) % banks.length].cloneNode(); a.volume = max(0, min(1, (1 - d / 45) ** 1.5 * (i === 0 ? 1 : .75))); a.playbackRate = .97 + Math.random() * .06; a.play().catch(() => {});
  }

  let t = 0, lastU = 0, called = 0, greeted = -99;
  const hours = () => clock.hour >= FROM && clock.hour < TILL;
  function start() { state.seg = 0; state.dir = 1; state.x = ROUTE[0][0]; state.z = ROUTE[0][1]; state.stop = 0; const B = built; B.man.yaw = PI; B.boy.x = state.x + .8; B.boy.z = state.z + .4; B.man.fr = 0; }
  function step(dt) {
    if (!on || !built) return; const B = built, h = clock.hour, { man, boy } = B; t += dt;
    if (capT > 0 && (capT -= dt) <= 0 && cap) cap.style.opacity = 0;
    const out = hours();
    if (out && !state.out) start();
    if (!out && state.out && h >= TILL && h < TILL + .5) say('السحور خلص، ربنا يتقبل', 'Suhoor is over. May your fast be accepted', 4);
    state.out = out; man.vis = boy.vis = out;
    // the waiting spot: outside his hours it brings the clock to suhoor
    if (B.spot.step(dt, st, !out && !st.riding && !clock.sweeping, .9)) { clock.jump(FROM + .05, 2.6); say('المسحراتي جاي دلوقتي', 'The mesaharaty is on his way: suhoor time, 2:00', 4.5); }
    if (!out) { if (hypot(st.x - WAIT.x, st.z - WAIT.z) < 4 && t - greeted > 25) { greeted = t; say('المسحراتي بيعدّي من الساعة ٢ للفجر', 'The mesaharaty passes from 2:00 till fajr. Stand in the ring to wait for him', 5); } places[0].x = ROUTE[0][0]; places[0].z = ROUTE[0][1]; return; }
    const d = hypot(state.x - st.x, state.z - st.z);
    if (state.stop > 0) {
      state.stop -= dt; const yaw = ROUTE[state.seg][2]; turn(man, yaw, dt, 4); turn(boy, atan2(man.x - boy.x, man.z - boy.z), dt, 3);
      B.troupe.play(0, state.stop > 3.2 ? 'beat' : 'call', .35); B.troupe.play(1, 'stand', .35);
      if (state.stop <= 3 && !called) { called = 1; const c = CALLS[state.calls++ % CALLS.length]; if (d < 30) say(c[0], c[1], 4); for (const w of B.windows) if (w.stop[0] === ROUTE[state.seg][0] && w.stop[1] === ROUTE[state.seg][1] && w.wake < 0) { w.wake = .5 + Math.random() * 1.6; } }
    } else {
      let next = state.seg + state.dir; if (next < 0 || next >= ROUTE.length) { state.dir *= -1; next = state.seg + state.dir; }
      const [tx, tz] = ROUTE[next], dx = tx - state.x, dz = tz - state.z, l = hypot(dx, dz), v = GAIT * man.sh;
      // he waits for whoever stands in his way
      const blocked = d < 1.1 && (st.x - state.x) * dx + (st.z - state.z) * dz > 0 && abs(st.y) < 1;
      if (l <= v * dt) { state.x = tx; state.z = tz; state.seg = next; if (ROUTE[next][2] !== undefined) { state.stop = 7; called = 0; } }
      else if (!blocked) { state.x += dx / l * v * dt; state.z += dz / l * v * dt; }
      turn(man, atan2(dx, dz), dt, 5); B.troupe.play(0, blocked ? 'beat' : 'walk', .3);
    }
    man.x = state.x; man.z = state.z; man.y = floorAt(man.x, man.z);
    // the boy keeps at his right side, half a step ahead
    const gx = man.x - cos(man.yaw) * .78 + sin(man.yaw) * .35, gz = man.z + sin(man.yaw) * .78 + cos(man.yaw) * .35, bx = gx - boy.x, bz = gz - boy.z, bl = hypot(bx, bz), bv = min(bl * 2.5, 1.7);
    if (bl > .12 && state.stop <= 0) { boy.x += bx / bl * bv * dt; boy.z += bz / bl * bv * dt; turn(boy, bl > .35 ? atan2(bx, bz) : man.yaw, dt, 5); B.troupe.play(1, 'walk', .25); boy.rate = max(.55, min(1.5, bv / 1.0)); }
    else if (state.stop <= 0) { B.troupe.play(1, 'stand', .3); turn(boy, man.yaw, dt, 3); boy.rate = 1; }
    boy.y = floorAt(boy.x, boy.z);
    B.troupe.step(dt);
    // drum beats as the stick lands
    if (man.clip !== 'call') { const u = man.fr / man.n; BEATS.forEach((b, i) => { if (lastU <= u ? b > lastU && b <= u : b > lastU || b <= u) hit(i, d); }); lastU = u; }
    places[0].x = state.x; places[0].z = state.z;
  }
  const turn = (p, yaw, dt, k) => { p.yaw += (((yaw - p.yaw + PI) % TAU + TAU) % TAU - PI) * min(1, dt * k); };

  const a = new THREE.Vector3(), b = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  function draw(dt) {
    if (!on || !built) return; const B = built, { man, boy } = B; B.group.visible = true; B.spot.draw(dt || 0, st, !hours(), false);
    const vis = man.vis;
    B.drumW.visible = B.stickW.visible = B.lanternW.visible = B.pool.visible = vis;
    if (vis) {
      B.troupe.wear(man, 'spine03', [0, 0, 0], B.drumW);
      // the stick runs from his right hand to the drum head, lifting off it between beats
      B.troupe.joint(man, 'finger2-1.R', a); const k = man.clip === 'call' ? 1 : lift(man.fr / man.n);
      B.troupe.point(man, 'spine03', [B.head.x - .02, B.head.y + k * .13, B.head.z], b); if (man.clip === 'call') b.set(a.x, a.y + .3, a.z).addScaledVector(UP, 0);
      B.stickW.position.copy(a); B.stickW.quaternion.setFromUnitVectors(UP, b.sub(a).normalize());
      B.troupe.joint(boy, 'finger3-1.R', a); B.lanternW.position.set(a.x, a.y + .012, a.z); const sw = sin(t * 4.2) * (boy.clip === 'walk' ? .16 : .05); B.lanternW.rotation.set(sw * cos(boy.yaw), boy.yaw, -sw * sin(boy.yaw));
      B.pool.position.set(a.x, boy.y + .025, a.z); B.pool.material.opacity = .26 + .03 * sin(t * 9) * sin(t * 5.3);
    }
    // the windows: asleep, then a light, then the shutters swing open
    const night = hours() || (clock.hour >= TILL && clock.hour < 6);
    let woken = 0;
    for (const w of B.windows) {
      if (!night) { w.wake = -1; w.k = 0; } else if (w.wake >= 0) { if (w.wake > 0) w.wake = max(0, w.wake - (dt || 0)); else w.k = min(1, w.k + (dt || 0) * .55); }
      if (w.k > 0) woken++;
      const light = sm(0, .25, w.k), open = sm(.3, 1, w.k); w.roomMat.color.setScalar(.04 + light * .96); w.halo.opacity = .42 * light; w.halo.visible = light > 0;
      w.shutters[0].rotation.y = -open * 2.35; w.shutters[1].rotation.y = open * 2.35;
      w.g.visible = hypot(w.x - cam.position.x, w.z - cam.position.z) < 70;
    }
    state.woken = woken;
  }

  async function set(v) {
    on = !!v;
    if (on) {
      if (!built) { building ||= build(); try { built = await building; } catch (e) { console.warn('mesaharaty: could not build', e.stack || e); on = false; building = null; return; } }
      if (!on) return; built.group.visible = true;
    } else {
      if (cap) cap.style.opacity = 0; state.out = false;
      if (built) { built.group.visible = false; built.spot.mesh.visible = false; for (const w of built.windows) { w.k = 0; w.wake = -1; } }
    }
  }
  return {
    set, step, draw, places, solids, sounds,
    key() { return false; },
    reset() { state.out = false; state.calls = 0; if (built) { built.spot.reset(); for (const w of built.windows) { w.k = 0; w.wake = -1; } } },
    ready: () => building || Promise.resolve(),
    get windows() { return built?.windows.map(w => [+w.x.toFixed(2), w.y, +w.z.toFixed(2), w.stop[0], w.stop[1], +w.k.toFixed(2), +w.wake.toFixed(2), w.g.visible]) || []; },
    get state() { return { on, built: !!built, ...state, windows: built?.windows.length || 0 }; },
  };
}
