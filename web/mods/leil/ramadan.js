// The Ramadan evening (&ramadan, the Y key, the clock panel): lanterns and paper pennants across the streets, tables of mercy on the
// square, streets that empty before sunset, the cannon on the hill, a run to get iftar to people before the call to prayer, and the
// mesaharaty walking with his drum before dawn. Nothing here makes a sound.
import * as THREE from 'three';
import { loadKit, instances, canvas } from './ramadan-kit.js';

const { sin, cos, PI, min, max, hypot, abs, floor } = Math, TAU = PI * 2;
const TABLES = [{ x: -21.5, z: -98.75 }, { x: -46.5, z: -98.75 }], UNITS = 5, SEATS = 9, BENCH = .64;
const START = { x: -9.6, z: -102 }; // on the open pavement: behind the kiosk nobody found it
const RUN = 110, PAY = 5, BONUS = 5;
// who is waiting for a meal, and what each says when it comes
const WAITING = [
  { x: -7.9, z: -72, yaw: PI / 2, say: ['رمضان كريم', 'Ramadan kareem'] },
  { x: 7.9, z: -46, yaw: -PI / 2, say: ['تسلم إيدك يا ابني', 'Bless your hands, son'] },
  { x: -7.9, z: -22, yaw: PI / 2, say: ['ربنا يتقبل منك', 'May God accept it from you'] },
  { x: 42, z: -89.6, yaw: 0, say: ['الله ينور عليك', 'God light your way'] },
  { x: -39, z: -90.3, yaw: 0, say: ['كتر خيرك', 'Thank you for your kindness'] }];
const HILL_GUN = { x: 212, z: 6 };
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export async function make(ctx, clock) {
  const { S, R, st, city, cam, TEST } = ctx, P = city.parts.people;
  const T = globalThis.KH_TOWN, [{ makeCrowdMeshes, newPerson, playClip }, { makeLook }, { makeSpot }, time, { solids }] = await Promise.all(
    [import(`../../${T}/people-render.js`), import(`../../${T}/people-looks.js`), import('../quests/spot.js'), import(`../../${T}/time.js`), import(`../../${T}/cast-things.js`)]);
  const SUNSET = time.SUNSET, DAWN = time.DAWN;
  const Q = () => ctx.mods?.map(m => m.Q).find(Boolean), lampsExtra = globalThis.KH_LAMPS_EXTRA ||= [];
  let on = false, built = null, building = null;

  // ---------- words on the screen: Egyptian Arabic, English under it
  let cap = null, capT = 0;
  if (!TEST) {
    const css = document.createElement('style'); css.textContent = `#rmd{position:fixed;left:50%;bottom:104px;transform:translateX(-50%);z-index:1;pointer-events:none;background:#0c1e2ae8;border:1px solid #ffffff1c;border-radius:12px;padding:8px 18px;color:#fff;text-align:center;opacity:0;transition:opacity .3s;max-width:88vw}#rmd.on{opacity:1}#rmd b{display:block;font-size:19px;direction:rtl}#rmd span{font-size:13px;color:#bfe9df}`; document.head.append(css);
    cap = document.createElement('div'); cap.id = 'rmd'; cap.innerHTML = '<b lang="ar"></b><span></span>'; document.body.append(cap);
  }
  const said = [];
  const say = (ar, en, s = 4) => { said.push(en); if (!cap) return; cap.firstChild.textContent = ar; cap.lastChild.textContent = en; capT = s; cap.classList.add('on'); };

  async function build() {
    const { models, glass } = await loadKit(['fanous-near', 'fanous-mid', 'table', 'bench', 'setting', 'cannon', 'drum']);
    const group = new THREE.Group(); group.name = 'ramadan'; group.visible = false; S.add(group);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), e = new THREE.Euler(0, 0, 0, 'YXZ'), col = new THREE.Color();
    const at = (x, y, z, yaw = 0, sc = 1, rz = 0) => (e.set(0, yaw, rz), M.compose(v.set(x, y, z), q.setFromEuler(e), s.setScalar(sc)));
    const Rn = (() => { let k = 7; return () => (k = (k * 16807) % 2147483647) / 2147483647; })();

    // ---------- strings across the main street and along the tables: cord, paper pennants, little bulbs, lanterns
    const flagPos = [], flagCol = [], flagSway = [], cord = [], bulbs = [], lanterns = [];
    const PAPER = [0xd8342c, 0x1d8f57, 0xf2b824, 0x2a62c8, 0xf1ead8, 0xb8327e];
    const quad3 = (a, b, c, color, sway) => { for (const [p, w] of [[a, sway[0]], [b, sway[1]], [c, sway[2]]]) { flagPos.push(p.x, p.y, p.z); flagCol.push(color.r, color.g, color.b); flagSway.push(w); } };
    function string(a, b, sag, { flags = true, hang = [] } = {}) {
      const len = a.distanceTo(b), n = max(8, Math.round(len / .34)), pt = t => new THREE.Vector3().lerpVectors(a, b, t).setY(a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t));
      for (let i = 0; i < n; i++) { const p0 = pt(i / n), p1 = pt((i + 1) / n); cord.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
        if (flags) { const d = p1.clone().sub(p0), mid = p0.clone().addScaledVector(d, .5), tip = mid.clone(); tip.y -= .27 + Rn() * .03; const c = new THREE.Color(PAPER[(i + floor(a.z)) % 6 + (i + floor(a.z) < 0 ? 6 : 0)]); quad3(p0.clone().addScaledVector(d, .1), p0.clone().addScaledVector(d, .9), tip, c, [0, 0, 1]); }
        if (i % 3 === 1) bulbs.push([p0.x, p0.y - .06, p0.z]); }
      for (const [t, size, drop] of hang) { const p = pt(t); cord.push(p.x, p.y, p.z, p.x, p.y - drop, p.z); lanterns.push({ x: p.x, y: p.y - drop - .57 * size, z: p.z, size, ph: Rn() * TAU }); }
    }
    for (let z = -80, i = 0; z <= 84; z += 8.2, i++) string(new THREE.Vector3(-9.4, 6.4, z + (i % 2 ? 1.2 : -1.2)), new THREE.Vector3(9.4, 6.4, z - (i % 2 ? 1.2 : -1.2)), .7, { hang: i % 2 ? [[.34, 1.25, .25], [.66, 1.25, .25]] : [[.5, 1.9, .2]] });
    for (const t of TABLES) { for (const dx of [-6, 0, 6]) string(new THREE.Vector3(t.x + dx, 4.3, t.z - 4.6), new THREE.Vector3(t.x + dx, 4.3, t.z + 4.6), .5, { hang: [[.5, 1.0, .12]] });
      for (const dz of [-1.5, 1.5]) string(new THREE.Vector3(t.x - 6, 3.5, t.z + dz), new THREE.Vector3(t.x + 6, 3.5, t.z + dz), .35, { flags: false }); }
    // slim painted posts that hold the strings over the tables
    const posts = []; for (const t of TABLES) { for (const dx of [-6, 0, 6]) for (const dz of [-4.6, 4.6]) posts.push([t.x + dx, t.z + dz, 4.35]); for (const dx of [-6, 6]) for (const dz of [-1.5, 1.5]) posts.push([t.x + dx, t.z + dz, 3.55]); }
    const tick = { value: 0 };
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(flagPos, 3)); fg.setAttribute('color', new THREE.Float32BufferAttribute(flagCol, 3)); fg.setAttribute('aSway', new THREE.Float32BufferAttribute(flagSway, 1)); fg.computeVertexNormals();
    const paper = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: THREE.DoubleSide });
    paper.onBeforeCompile = sh => { sh.uniforms.uT = tick; sh.vertexShader = 'attribute float aSway; uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed.z += sin(uT * 2.3 + position.x * 2.1 + position.z) * .07 * aSway; transformed.x += sin(uT * 1.7 + position.z * 3.) * .03 * aSway;'); };
    paper.customProgramCacheKey = () => 'kh-pennant';
    const flags = new THREE.Mesh(fg, paper); flags.name = 'pennants'; group.add(flags);
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cord, 3)); group.add(new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: 0x2a241c })));
    const many = (geo, mat, list, place) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((o, i) => { place(o, i); m.setMatrixAt(i, M); }); m.computeBoundingSphere(); group.add(m); return m; };
    many(new THREE.CylinderGeometry(.035, .05, 1, 8), new THREE.MeshStandardMaterial({ color: 0x1f4a3a, roughness: .5, metalness: .5 }), posts, ([x, z, h]) => at(x, city.floor(x, z, 1) + h / 2, z).scale(v.set(1, h, 1)));
    const bulbMat = new THREE.MeshBasicMaterial(), bulbMesh = many(new THREE.SphereGeometry(.035, 8, 6), bulbMat, bulbs, ([x, y, z]) => at(x, y, z));
    bulbs.forEach((_, i) => bulbMesh.setColorAt(i, col.set([0xffc766, 0xff6a4a, 0x66d98a, 0x6fa8ff][i % 4])));

    // lanterns: three levels of detail by distance; a soft glow round each after dark
    const far = (() => { const prof = [[0, 0], [.03, .06], [.09, .11], [.128, .31], [.148, .33], [.09, .37], [.11, .39], [.012, .49], [0, .52]].map(([r, y]) => new THREE.Vector2(r, y));
      const amber = new THREE.MeshStandardMaterial({ color: 0xc8892e, emissive: 0xd8861c, emissiveIntensity: .12, roughness: .4, metalness: .4 }); glass.push(amber); return [{ geo: new THREE.LatheGeometry(prof, 6), mat: amber }]; })();
    const levels = [[14, instances(group, models['fanous-near'], lanterns.length)], [34, instances(group, models['fanous-mid'], lanterns.length, { shadow: false })], [110, instances(group, far, lanterns.length, { shadow: false })]];
    const hp = new Float32Array(lanterns.length * 3); lanterns.forEach((l, i) => hp.set([l.x, l.y + .22 * l.size, l.z], i * 3));
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.BufferAttribute(hp, 3));
    const dot = canvas(64, 64, g => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,225,160,1)'); gr.addColorStop(.3, 'rgba(255,170,70,.4)'); gr.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }, { repeat: false });
    const glow = new THREE.Points(hg, new THREE.PointsMaterial({ map: dot, size: 1.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); glow.name = 'lantern-glow'; group.add(glow);

    // ---------- the tables of mercy
    const evening = new THREE.Group(); group.add(evening);
    const tables = instances(evening, models.table, TABLES.length * UNITS), benches = instances(evening, models.bench, TABLES.length * UNITS * 2), settings = instances(evening, models.setting, TABLES.length * SEATS * 2, { shadow: false });
    // a runner of tentmakers' appliqué cloth down the middle, hanging over both ends
    const cloth = canvas(512, 128, (g, w, h) => { g.fillStyle = '#a32a22'; g.fillRect(0, 0, w, h); g.fillStyle = '#e9dcc0'; g.fillRect(0, 8, w, 6); g.fillRect(0, h - 14, w, 6); g.fillStyle = '#1c3f7a'; g.fillRect(0, 16, w, 10); g.fillRect(0, h - 26, w, 10);
      for (let i = 0; i < 4; i++) { const cx = 64 + i * 128; for (const [r, c, n] of [[36, '#e9dcc0', 8], [29, '#1d6b4a', 8], [19, '#e0a82e', 8], [9, '#1c3f7a', 6]]) { g.fillStyle = c; g.beginPath(); for (let k = 0; k <= n * 2; k++) { const a = k * PI / n, rr = k % 2 ? r * .62 : r; g.lineTo(cx + cos(a) * rr, h / 2 + sin(a) * rr); } g.fill(); }
        g.fillStyle = '#1c3f7a'; g.beginPath(); g.moveTo(cx + 64, 34); g.lineTo(cx + 82, 64); g.lineTo(cx + 64, 94); g.lineTo(cx + 46, 64); g.fill(); } });
    const clothMat = new THREE.MeshStandardMaterial({ map: cloth, roughness: .9, side: THREE.DoubleSide });
    let nt = 0, ns = 0; const seats = [];
    for (const t of TABLES) {
      const y = city.floor(t.x, t.z, 1), len = UNITS * 2.2;
      for (let u = 0; u < UNITS; u++, nt++) { const x = t.x + (u - (UNITS - 1) / 2) * 2.2; tables.set(nt, at(x, y, t.z)); benches.set(nt * 2, at(x, y, t.z - BENCH)); benches.set(nt * 2 + 1, at(x, y, t.z + BENCH)); }
      for (let i = 0; i < SEATS; i++) { const x = t.x + (i - (SEATS - 1) / 2) * (len - .7) / (SEATS - 1);
        for (const side of [-1, 1]) { settings.set(ns++, at(x + (Rn() - .5) * .06, y + .746, t.z + side * .235, side > 0 ? 0 : PI)); seats.push({ x, z: t.z + side * BENCH, y, yaw: side > 0 ? PI : 0 }); } }
      const runner = new THREE.PlaneGeometry(len + .5, .2, 60, 1).rotateX(-PI / 2), rp = runner.attributes.position, uv = runner.attributes.uv;
      for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), over = abs(x) - len / 2; rp.setY(i, over > 0 ? -over * 1.5 : .002 * sin(x * 7)); if (over > 0) rp.setX(i, Math.sign(x) * (len / 2 + over * .25)); uv.setX(i, uv.getX(i) * 12); }
      runner.computeVertexNormals(); const rm = new THREE.Mesh(runner, clothMat); rm.position.set(t.x, y + .744, t.z); rm.receiveShadow = true; evening.add(rm);
    }
    tables.count(nt); benches.count(nt * 2); settings.count(ns);
    const solid = solids(city), collide = TABLES.map(t => { const y = city.floor(t.x, t.z, 1); return solid.add(t.x, t.z, UNITS * 1.1, .42, y, y + .76); });
    for (const b of collide) b.y1 = -99; // (in the way only while the tables are out)

    // ---------- the cannon on the hill, its flash and smoke
    // the rock is uneven: feel for the top of it from above and stand the gun on a stone platform over the highest point
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0, 70), ground = [], hits = []; ray.camera = cam; S.updateMatrixWorld(true);
    S.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.geometry.isInstancedBufferGeometry || o.material.side === THREE.BackSide) return; o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); const b = o.geometry.boundingSphere; if (b.radius < 900 && Math.hypot(b.center.x + o.matrixWorld.elements[12] - HILL_GUN.x, b.center.z + o.matrixWorld.elements[14] - HILL_GUN.z) < b.radius + 4) ground.push(o); });
    let top = city.floor(HILL_GUN.x, HILL_GUN.z, 60);
    for (const dx of [-1.8, 0, 1.8]) for (const dz of [-1.4, 0, 1.4]) { ray.ray.origin.set(HILL_GUN.x + dx, 60, HILL_GUN.z + dz); hits.length = 0; for (const o of ground) try { o.raycast(ray, hits); } catch (err) { /* a mesh that cannot be asked */ } for (const h of hits) if (h.point.y > top && h.point.y < 45) top = h.point.y; }
    const stone = canvas(256, 256, g => { g.fillStyle = '#b09a78'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 43) for (let x = -(y / 43 % 2) * 40; x < 256; x += 80) { g.fillStyle = `hsl(35,${22 + Rn() * 10}%,${50 + Rn() * 14}%)`; g.fillRect(x + 2, y + 2, 76, 39); } for (let i = 0; i < 1800; i++) { g.fillStyle = 'rgba(60,44,28,.18)'; g.fillRect(Rn() * 256, Rn() * 256, 2, 2); } });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3, 3.4), new THREE.MeshStandardMaterial({ map: stone, roughness: .92 })); plinth.position.set(HILL_GUN.x, top - 1.35, HILL_GUN.z); plinth.castShadow = plinth.receiveShadow = true; group.add(plinth);
    const gunY = top + .15, gun = instances(group, models.cannon, 1); gun.set(0, at(HILL_GUN.x, gunY, HILL_GUN.z, PI, 1.25)); gun.count(1);
    const puff = canvas(128, 128, g => { for (let i = 0; i < 60; i++) { const a = Rn() * TAU, r = Rn() * 34, x = 64 + cos(a) * r, y = 64 + sin(a) * r, rad = 10 + Rn() * 22; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, { repeat: false });
    const smoke = Array.from({ length: 34 }, () => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, color: 0xd8d2cc, opacity: 0 })); sp.visible = false; group.add(sp); return sp; });
    const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffe0a0 })); flash.visible = false; group.add(flash);
    const muzzle = new THREE.Vector3(HILL_GUN.x - 1.15, gunY + 1.2, HILL_GUN.z);

    // ---------- people: at the tables, waiting for a meal, the gunner, the mesaharaty
    const assets = P.assets, names = assets.names, list = [];
    const person = (name, x, y, z, yaw, clip, o = {}) => { const look = makeLook(name, Rn, true), p = newPerson(assets, names.indexOf(name), look, { x, y, z, yaw, vis: false, ...o }); playClip(assets, p, clip, Rn(), 0); p.rate = .8 + Rn() * .4; list.push(p); return p; };
    const WHO = ['man_shirt', 'man_tee', 'man_polo', 'woman_tunic', 'youth_tee', 'youth_hoodie', 'girl_bob', 'girl_pony'].filter(n => names.includes(n));
    const guests = []; seats.forEach((seat, i) => { if (i % 2 === 0 || i % 9 === 1) guests.push(person(WHO[floor(Rn() * WHO.length)], seat.x, seat.y, seat.z, seat.yaw, 'sit', { n_: i, after: Rn() })); });
    const waiting = WAITING.map((w, i) => { const y = city.floor(w.x, w.z, 1); return { ...w, y, p: person(WHO[i % WHO.length], w.x, y, w.z, w.yaw, 'idle'), spot: makeSpot(S, { x: w.x + sin(w.yaw) * .9, y, z: w.z + cos(w.yaw) * .9, r: 1 }), done: true }; });
    const host = person('man_shirt', START.x + .2, city.floor(START.x, START.z, 1), START.z - 1.15, .3, 'idle');
    const gunner = person('man_tee', HILL_GUN.x + 1.6, gunY, HILL_GUN.z + 1.1, -PI / 2, 'idle');
    const walker = person('man_polo', 7.6, city.floor(7.6, 0, 1), 0, 0, names && assets.archs[0].info.drumwalk ? 'drumwalk' : 'walkS', { dir: 1 });
    walker.rate = 1; { const c = new THREE.Color(0xd9d2c0); walker.st.set([c.r, c.g, c.b], 0); walker.st.set([c.r * .9, c.g * .9, c.b * .9], 4); }
    const drum = instances(group, models.drum, 1);
    const crowd = makeCrowdMeshes(group, assets, list, { lodDist: 8, farDist: 80, own: true });
    const start = makeSpot(S, { x: START.x, y: city.floor(START.x, START.z, 1), z: START.z, r: .6 });
    for (const w of waiting) w.spot.mesh.visible = false; start.mesh.visible = false;
    for (const r of crowd.recs) r.mesh.castShadow = false; // (their soft contact shadows stay; a second pass of 20 skinned people is not worth it)
    // compile everything now, so nothing stalls later
    group.visible = true; R.compile(group, cam, S); group.visible = false;
    return { group, evening, collide, lanterns, levels, glow, glass, bulbMat, tick, smoke, flash, muzzle, list, guests, waiting, host, gunner, walker, drum, start, at, M, crowd };
  }

  // ---------- the streets empty before sunset and fill again after it
  let calm = 0;
  const V = new THREE.Vector3(), seen = (x, z) => { V.set(x, 1, z).project(cam); return V.z < 1 && abs(V.x) < 1.15 && abs(V.y) < 1.3; };
  const sim = city.parts.cars?.sim, carStep = sim?.step;
  if (carStep) sim.step = function (...a) {
    const cs = sim.cars; for (const c of cs) if (c.khGone) c.y = c.khY ?? 0;
    const r = carStep.apply(this, a);
    cs.forEach((c, i) => { const want = calm > 0 && (i * 7 % 10) / 10 < calm * .9; if (want !== !!c.khGone && (TEST || !seen(c.x, c.z) || hypot(c.x - st.x, c.z - st.z) > 110)) c.khGone = want; if (c.khGone) { c.khY = c.y; c.y = -60; } });
    return r;
  };
  function emptyStreets() {
    (P.people || []).forEach((p, i) => { const want = calm > 0 && (i * 11 % 16) / 16 < calm * .88; if (want !== !!p.khGone && (TEST || !seen(p.x, p.z) || hypot(p.x - st.x, p.z - st.z) > 90)) p.khGone = want; if (p.khGone) p.vis = false; });
  }

  // ---------- the cannon
  let shot = 99, shots = 0;
  const fire = () => { if (!on || !built) return; shot = 0; shots++; say('مدفع الإفطار!', 'The iftar cannon!', 3.5); later(3.8, () => say('المغرب أذّن', 'The sunset call to prayer. Time to break the fast', 6)); };
  clock.on('iftar', fire);
  clock.on('night', () => { if (on) say('رمضان كريم', 'Ramadan kareem. The streets fill up again', 5); });
  const pend = [], later = (t, f) => pend.push({ t, f });

  // ---------- the run
  let run = null, lastRun = null;
  const otherPrompt = () => { const q = Q(); return !!q && !q.now && !st.riding && q.places.some(p => p.on && hypot(st.x - p.x, st.z - p.z) + abs(st.base + st.y - p.y) * .7 < 2.6); };
  const ready = () => on && built && !run && !Q()?.now && !st.riding && clock.hour >= 15.5 && clock.hour < SUNSET - .02 && !otherPrompt();
  function begin() {
    run = { left: RUN, got: 0 }; for (const w of built.waiting) { w.done = false; w.spot.reset(); }
    Q()?.begin({ id: 'iftar-run', title: 'Iftar run', quit: () => end('quit') });
    if (clock.hour < 17.75) clock.jump(17.75, 1.5);
    say('وصّل الفطار قبل المغرب', 'Take five meals round before the sunset call. X to give up', 5);
  }
  function end(why) {
    const r = run; if (!r) return; run = null; for (const w of built.waiting) w.done = true;
    const q = Q(), all = r.got === WAITING.length, money = why === 'quit' ? 0 : r.got * PAY + (all ? BONUS : 0); lastRun = { why, got: r.got, money, time: RUN - r.left };
    if (q && money) { q.mem.money = (Number.isFinite(q.mem.money) ? q.mem.money : 100) + money; q.save(); }
    if (why !== 'quit' && r.got) globalThis.KH_REP?.add('downtown', r.got, 'You brought iftar to people', 'وصّلت الفطار للناس');
    if (q?.now?.id === 'iftar-run') q.stop(why === 'quit' ? 'quit' : all ? 'won' : 'lost', all ? { score: RUN - r.left, title: 'Every meal arrived', text: `LE ${money} for the run` } : why === 'quit' ? {} : { title: `${r.got} of ${WAITING.length} meals`, text: `The call sounded. LE ${money} for the run` });
    else q?.hud(null);
    if (why === 'quit') return;
    if (all) say('كل الوجبات وصلت. فطار هني', 'Every meal arrived. Enjoy your iftar', 5); else say('الأذان أذّن، والباقي هيوصل', 'The call has sounded; the rest will still get there', 5);
    later(2.2, () => clock.jump(SUNSET + .03, 2.5));
  }

  // ---------- each step
  let t = 0, drumT = 0, hostSaid = 0;
  function step(dt) {
    if (!on || !built) return; t += dt; const h = clock.hour, B = built;
    calm = smooth(17.3, 17.9, h) * (1 - smooth(18.7, 19.2, h));
    for (let i = pend.length - 1; i >= 0; i--) if ((pend[i].t -= dt) <= 0) pend.splice(i, 1)[0].f();
    if (capT > 0 && (capT -= dt) <= 0) cap?.classList.remove('on');
    const tables = h >= 14 && h < 21.5, eating = h >= SUNSET && h < 21.5;
    B.evening.visible = tables; B.host.vis = tables; for (const b of B.collide) b.y1 = tables ? b.y0 + .76 : -99;
    B.guests.forEach((p, i) => { p.vis = tables && (h > 17.2 + p.after * .8 || h >= SUNSET) && !(h > 20 + p.after); const clip = eating && assets_has('eatsit') ? 'eatsit' : 'sit'; if (p.clip !== clip) playClip(P.assets, p, clip, p.after, .5); });
    const dawnWalk = h >= 2.5 && h < DAWN + .2; B.walker.vis = dawnWalk;
    const advance = p => { const c = p.info, k = dt * p.rate * c.n / c.dur; p.fr = c.loop ? (p.fr + k) % c.n : min(c.n - 1, p.fr + k); if (p.bW > 0) p.bW = max(0, p.bW - dt / p.bFade); };
    for (const w of B.waiting) w.p.vis = !!run && !w.done || (w.served > 0 && (w.served -= dt) > 0);
    B.gunner.vis = h > 17 && h < 19;
    for (const p of B.list) if (p.vis) advance(p);
    if (dawnWalk) { const p = B.walker, sp = p.info.v * p.sw; p.z += p.dir * sp * dt; if (p.z > 55) p.dir = -1; if (p.z < -55) p.dir = 1; p.yaw = p.dir > 0 ? 0 : PI; p.y = city.floor(p.x, p.z, 1);
      if ((drumT -= dt) <= 0 && hypot(p.x - st.x, p.z - st.z) < 22) { drumT = 9; const lines = [['اصحى يا نايم، وحّد الدايم', 'Wake, sleeper; declare the One who is eternal'], ['سحورك يا صايم', 'Your suhoor, you who are fasting']]; const l = lines[(hostSaid++) % 2]; say(l[0], l[1], 4.5); } }
    // the start of the run and the meals
    if (B.start.step(dt, st, ready(), undefined)) begin();
    if (run) {
      run.left -= dt; const q = Q(); q?.hud(`${floor(max(0, run.left) / 60)}:${String(floor(max(0, run.left) % 60)).padStart(2, '0')}`, `${run.got} of ${WAITING.length} meals delivered`);
      let near = null, nd = 1e9;
      for (const w of B.waiting) { if (w.done) continue; const d = hypot(st.x - w.x, st.z - w.z); if (d < nd) { nd = d; near = w; }
        if (!st.riding && d < 2.2 && abs(st.base + st.y - w.y) < 1) { // running up to them is enough, no need to stop on the ring
          w.done = true; w.served = 4; run.got++; playClip(P.assets, w.p, 'wave', 0, .2); w.p.rate = 1; say(w.say[0], w.say[1], 3); later(3.6, () => playClip(P.assets, w.p, 'idle', 0, .3)); } }
      if (near) q?.target({ x: near.x, y: near.y + 2.1, z: near.z });
      if (run.got === WAITING.length) end('won'); else if (run.left <= 0) end('lost');
    } else if (ready() && hypot(st.x - START.x, st.z - START.z) < 6 && t - (B.invited ?? -99) > 30) { B.invited = t; say('عايز تساعدنا نوصّل الفطار؟', 'Will you help us get the iftar round? Step into the ring', 4.5); }
  }
  const assets_has = n => !!P.assets.archs[0].info[n];

  function draw(dt) {
    if (!on || !built) return; const B = built, h = clock.hour, night = clock.night;
    B.group.visible = true; B.tick.value += dt || 0;
    emptyStreets();
    // lanterns: pick the level by distance, let them swing a little
    const n = [0, 0, 0], c = cam.position;
    for (const l of B.lanterns) { const d = hypot(l.x - c.x, l.y - c.y, l.z - c.z), k = d < B.levels[0][0] ? 0 : d < B.levels[1][0] ? 1 : d < B.levels[2][0] ? 2 : -1; if (k < 0) continue;
      B.levels[k][1].set(n[k]++, B.at(l.x, l.y, l.z, l.ph, l.size, sin(B.tick.value * 1.3 + l.ph) * .035)); }
    B.levels.forEach(([, m], k) => m.count(n[k]));
    const lit = smooth(.02, .5, night) + smooth(17, 18.2, h) * (1 - smooth(18.2, 19, h)) * .5;
    for (const m of B.glass) m.emissiveIntensity = .1 + min(1, lit) * .72;
    B.glow.material.opacity = .5 * min(1, lit); B.glow.visible = lit > .02;
    B.bulbMat.color.setScalar(.45 + min(1, lit) * 1.1);
    // the drum hangs in front of the mesaharaty
    const w = B.walker; if (w.vis) B.drum.set(0, B.at(w.x + sin(w.yaw) * .3 - cos(w.yaw) * .1, w.y + 1.06 * w.sh, w.z + cos(w.yaw) * .3 + sin(w.yaw) * .1, w.yaw)); B.drum.count(w.vis ? 1 : 0);
    // flash and smoke
    shot += dt || 0;
    B.flash.visible = shot < .35; if (B.flash.visible) { B.flash.position.copy(B.muzzle); B.flash.scale.setScalar(5 + shot * 40); B.flash.material.opacity = 1 - shot / .35; }
    B.smoke.forEach((sp, i) => { const born = i * .012, a = shot - born; sp.visible = a > 0 && a < 16; if (!sp.visible) return; const k = 1 - Math.exp(-a * 1.4), sx = sin(i * 12.9) , sy = sin(i * 4.7), sz = sin(i * 7.3), reach = 3 + (i % 9) * 1.5;
      sp.position.set(B.muzzle.x - k * reach + sx * k * 2.2 - a * .5, B.muzzle.y + k * (1.5 + sy * 2.2) + a * (.75 + (i % 5) * .12), B.muzzle.z + sz * k * 3.2 + a * .2); sp.scale.setScalar(1.2 + k * 4.5 + a * .5); sp.material.opacity = .6 * min(1, a * 9) * (1 - smooth(5, 16, a)); });
    B.start.draw(dt || 0, st, ready(), true);
    for (const x of B.waiting) x.spot.draw(dt || 0, st, !!run && !x.done, true);
    B.crowd.group.visible = true;
  }

  async function set(v) {
    on = !!v; clock.ramadan = on;
    if (on) {
      if (!built) { building ||= build(); try { built = await building; } catch (e) { console.warn('ramadan: could not build', e.message); on = clock.ramadan = false; building = null; return; } }
      if (!on) return;
      built.group.visible = true; lampsExtra.length = 0; for (const l of built.lanterns) lampsExtra.push([l.x, l.z, 3.4 * l.size + 1, .30, .17, .06, max(0, l.y - 5)]);
      say('رمضان كريم', 'Ramadan kareem', 4);
    } else {
      if (run) end('quit'); calm = 0; lampsExtra.length = 0;
      if (built) { built.group.visible = false; built.start.mesh.visible = false; for (const w of built.waiting) w.spot.mesh.visible = false; for (const b of built.collide) b.y1 = -99; }
      for (const p of P.people || []) p.khGone = false;
      cap?.classList.remove('on');
    }
  }

  return {
    set, step, draw,
    key(code, down) { if (run && code === 'KeyX' && down && !Q()) { end('quit'); return true; } return false; },
    reset() { if (run) end('quit'); shot = 99; pend.length = 0; },
    blur() {},
    get state() { return { on, built: !!built, run: run && { ...run }, lastRun, shots, said, calm, B: built }; },
    ready: () => building || Promise.resolve(),
  };
}
