// The Ramadan evening (&ramadan, the Y key, the clock panel): pennants and bulbs on the main street, the city's lanterns and cloth
// (decor.js), the tables of mercy (maeda.js), the iftar cannon (cannon.js), the mesaharaty (mesaharaty.js), streets that empty before
// sunset, and a run to get iftar to people before the call to prayer. Nothing here makes a sound of its own.
import * as THREE from 'three';

const { sin, cos, PI, min, max, hypot, abs, floor } = Math, TAU = PI * 2;
const START = { x: -9.6, z: -102 }; // on the open pavement: behind the kiosk nobody found it
const RUN = 110, PAY = 5, BONUS = 5;
// who is waiting for a meal, and what each says when it comes
const WAITING = [
  { x: -7.9, z: -72, yaw: PI / 2, say: ['رمضان كريم', 'Ramadan kareem'] },
  { x: 7.9, z: -46, yaw: -PI / 2, say: ['تسلم إيدك يا ابني', 'Bless your hands, son'] },
  { x: -7.9, z: -22, yaw: PI / 2, say: ['ربنا يتقبل منك', 'May God accept it from you'] },
  { x: 42, z: -89.6, yaw: 0, say: ['الله ينور عليك', 'God light your way'] },
  { x: -39, z: -90.3, yaw: 0, say: ['كتر خيرك', 'Thank you for your kindness'] }];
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
    const group = new THREE.Group(); group.name = 'ramadan'; group.visible = false; S.add(group);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), e = new THREE.Euler(0, 0, 0, 'YXZ'), col = new THREE.Color();
    const at = (x, y, z, yaw = 0, sc = 1, rz = 0) => (e.set(0, yaw, rz), M.compose(v.set(x, y, z), q.setFromEuler(e), s.setScalar(sc)));
    const Rn = (() => { let k = 7; return () => (k = (k * 16807) % 2147483647) / 2147483647; })();

    // ---------- strings across the main street: cord, paper pennants, little bulbs (decor.js hangs its lanterns from them)
    const flagPos = [], flagCol = [], flagSway = [], cord = [], bulbs = [];
    const PAPER = [0xd8342c, 0x1d8f57, 0xf2b824, 0x2a62c8, 0xf1ead8, 0xb8327e];
    const quad3 = (a, b, c, color, sway) => { for (const [p, w] of [[a, sway[0]], [b, sway[1]], [c, sway[2]]]) { flagPos.push(p.x, p.y, p.z); flagCol.push(color.r, color.g, color.b); flagSway.push(w); } };
    function string(a, b, sag, dressed) {
      const len = a.distanceTo(b), n = max(8, Math.round(len / .34)), pt = t => new THREE.Vector3().lerpVectors(a, b, t).setY(a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t));
      for (let i = 0; i < n; i++) { const p0 = pt(i / n), p1 = pt((i + 1) / n); cord.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
        if (dressed) { const d = p1.clone().sub(p0), mid = p0.clone().addScaledVector(d, .5), tip = mid.clone(); tip.y -= .27 + Rn() * .03; const c = new THREE.Color(PAPER[(i + floor(a.z)) % 6 + (i + floor(a.z) < 0 ? 6 : 0)]); quad3(p0.clone().addScaledVector(d, .1), p0.clone().addScaledVector(d, .9), tip, c, [0, 0, 1]); }
        if (dressed && i % 3 === 1) bulbs.push([p0.x, p0.y - .06, p0.z]); }
    }
    for (let z = -80, i = 0; z <= 84; z += 8.2, i++) string(new THREE.Vector3(-9.4, 6.4, z + (i % 2 ? 1.2 : -1.2)), new THREE.Vector3(9.4, 6.4, z - (i % 2 ? 1.2 : -1.2)), .7, z >= -48);
    
    
    const tick = { value: 0 };
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(flagPos, 3)); fg.setAttribute('color', new THREE.Float32BufferAttribute(flagCol, 3)); fg.setAttribute('aSway', new THREE.Float32BufferAttribute(flagSway, 1)); fg.computeVertexNormals();
    const paper = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: THREE.DoubleSide });
    paper.onBeforeCompile = sh => { sh.uniforms.uT = tick; sh.vertexShader = 'attribute float aSway; uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed.z += sin(uT * 2.3 + position.x * 2.1 + position.z) * .07 * aSway; transformed.x += sin(uT * 1.7 + position.z * 3.) * .03 * aSway;'); };
    paper.customProgramCacheKey = () => 'kh-pennant';
    const flags = new THREE.Mesh(fg, paper); flags.name = 'pennants'; group.add(flags);
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cord, 3)); group.add(new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: 0x2a241c })));
    const many = (geo, mat, list, place) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((o, i) => { place(o, i); m.setMatrixAt(i, M); }); m.computeBoundingSphere(); group.add(m); return m; };
    
    const bulbMat = new THREE.MeshBasicMaterial(), bulbMesh = many(new THREE.SphereGeometry(.035, 8, 6), bulbMat, bulbs, ([x, y, z]) => at(x, y, z));
    bulbs.forEach((_, i) => bulbMesh.setColorAt(i, col.set([0xffc766, 0xff6a4a, 0x66d98a, 0x6fa8ff][i % 4])));

    
    const maeda = await (await import('./maeda.js')).make(ctx, clock); await maeda.set(true);
    const mb = [...maeda.solids.boxes.map(solidBox), ...maeda.solids.circles.map(c => solidBox({ x0: c.x - c.r, x1: c.x + c.r, z0: c.z - c.r, z1: c.z + c.r, y0: c.y0, y1: c.y1 }))];
    maeda.set(false);
    // ---------- lanterns, cloth and lights over the city (its circles stand inside its boxes, so the boxes are enough)
    let decor = null, db = [];
    try { decor = await (await import('./decor.js')).make(ctx, clock); await decor.set(true); db = decor.solids.boxes.map(solidBox); decor.set(false); }
    catch (e) { console.warn('ramadan: decorations left out', e.message); decor = null; }
    // ---------- the cannon on the Nile promenade and the mesaharaty: each keeps its own spot, words and hours
    const extras = [], eb = [];
    for (const name of ['cannon', 'mesaharaty']) try {
      const m = await (await import(`./${name}.js`)).make(ctx, clock); await m.set(true);
      eb.push(...m.solids.boxes.map(solidBox), ...m.solids.circles.map(c => solidBox({ x0: c.x - c.r, x1: c.x + c.r, z0: c.z - c.r, z1: c.z + c.r, y0: c.y0, y1: c.y1 })));
      await m.set(false); extras.push(Object.assign(m, { name }));
    } catch (e) { console.warn('ramadan: ' + name + ' left out', e.message); }
    globalThis.KH_RAMADAN_PLACES = [...extras.flatMap(m => m.places), ...maeda.places, ...(decor?.places || [])]; // (the map reads these while Ramadan is on)

    // ---------- people: waiting for a meal, and the man who hands the meals out
    const assets = P.assets, names = assets.names, list = [];
    const person = (name, x, y, z, yaw, clip, o = {}) => { const look = makeLook(name, Rn, true), p = newPerson(assets, names.indexOf(name), look, { x, y, z, yaw, vis: false, ...o }); playClip(assets, p, clip, Rn(), 0); p.rate = .8 + Rn() * .4; list.push(p); return p; };
    const WHO = ['man_shirt', 'man_tee', 'man_polo', 'woman_tunic', 'youth_tee', 'youth_hoodie', 'girl_bob', 'girl_pony'].filter(n => names.includes(n));
    
    const waiting = WAITING.map((w, i) => { const y = city.floor(w.x, w.z, 1); return { ...w, y, p: person(WHO[i % WHO.length], w.x, y, w.z, w.yaw, 'idle'), spot: makeSpot(S, { x: w.x + sin(w.yaw) * .9, y, z: w.z + cos(w.yaw) * .9, r: 1 }), done: true }; });
    const host = person('man_shirt', START.x + .2, city.floor(START.x, START.z, 1), START.z - 1.15, .3, 'idle');
    const crowd = makeCrowdMeshes(group, assets, list, { lodDist: 8, farDist: 80, own: true });
    const start = makeSpot(S, { x: START.x, y: city.floor(START.x, START.z, 1), z: START.z, r: .6 });
    for (const w of waiting) w.spot.mesh.visible = false; start.mesh.visible = false;
    for (const r of crowd.recs) r.mesh.castShadow = false; // (their soft contact shadows stay; a second pass of 20 skinned people is not worth it)
    // compile everything now, so nothing stalls later
    group.visible = true; R.compile(group, cam, S); group.visible = false;
    return { group, maeda, mb, decor, db, extras, eb, bulbMat, tick, list, waiting, host, start, at, M, crowd };
  }

  // something solid that can be put away (y1 -99) and brought back (to .top)
  function solidBox(b) {
    const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, w = b.x1 - b.x0, d = b.z1 - b.z0;
    const o = city.solid ? city.solid(x, z, w, d, b.y0, b.y1) : solids(city).add(x, z, w / 2, d / 2, b.y0, b.y1);
    o.top = o.y1; o.y1 = -99; return o;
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
  // Only people out walking go indoors. Whoever has a place (cashier, baristas, attendants, sellers, the station's friends and the
  // maw2af's callers and drivers, anyone sitting or chatting) has a role other than 'walk' and stays. P.list are the drawn people;
  // P.people are only their circles for the cars and the games, in the same order.
  function gate(p) { // vis also reads false while he is indoors, so what he carries (placed inside people.update) goes with him
    let vis = p.vis; p.khGone = false;
    Object.defineProperty(p, 'vis', { get: () => vis && !p.khGone, set: v => { vis = v; }, enumerable: true, configurable: true });
  }
  function emptyStreets() {
    (P.list || []).forEach((p, i) => {
      if (p.khGone === undefined) gate(p);
      const walking = p.role === 'walk', want = walking && calm > 0 && (i * 11 % 16) / 16 < calm * .88;
      // (somebody taken round again to a post comes back at once)
      if (want !== p.khGone && (!walking || TEST || !seen(p.x, p.z) || hypot(p.x - st.x, p.z - st.z) > 90)) p.khGone = want;
      const soft = P.people[i]; soft.vis = !p.khGone; if (p.khGone) soft.x = soft.z = 1e5; // (nothing brakes for or bumps into somebody who is not there)
    });
  }

  // ---------- the evening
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
  let t = 0;
  function step(dt) {
    if (!on || !built) return; t += dt; const h = clock.hour, B = built;
    calm = smooth(17.3, 17.9, h) * (1 - smooth(18.7, 19.2, h));
    for (let i = pend.length - 1; i >= 0; i--) if ((pend[i].t -= dt) <= 0) pend.splice(i, 1)[0].f();
    if (capT > 0 && (capT -= dt) <= 0) cap?.classList.remove('on');
    const tables = h >= 14 && h < 21.5; B.maeda.step(dt); B.decor?.step(dt); for (const m of B.extras) m.step(dt);
    B.host.vis = tables;
    const advance = p => { const c = p.info, k = dt * p.rate * c.n / c.dur; p.fr = c.loop ? (p.fr + k) % c.n : min(c.n - 1, p.fr + k); if (p.bW > 0) p.bW = max(0, p.bW - dt / p.bFade); };
    for (const w of B.waiting) w.p.vis = !!run && !w.done || (w.served > 0 && (w.served -= dt) > 0);
    for (const p of B.list) if (p.vis) advance(p);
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

  function draw(dt) {
    if (!on || !built) return; const B = built, h = clock.hour, night = clock.night;
    B.group.visible = true; B.tick.value += dt || 0; B.maeda.draw(dt); B.decor?.draw(dt); for (const m of B.extras) m.draw(dt);
    emptyStreets();
    const lit = smooth(.02, .5, night) + smooth(17, 18.2, h) * (1 - smooth(18.2, 19, h)) * .5;
    B.bulbMat.color.setScalar(.45 + min(1, lit) * 1.1);
    B.start.draw(dt || 0, st, ready(), true);
    for (const x of B.waiting) x.spot.draw(dt || 0, st, !!run && !x.done, true);
    B.crowd.group.visible = true;
  }

  async function set(v) {
    on = !!v; clock.ramadan = on;
    if (on) {
      if (!built) { if (!building) { say('بنجهّز رمضان…', 'Setting up Ramadan…', 8); building = new Promise(r => setTimeout(r, 80)).then(build); } /* (the wait lets the line appear first) */ try { built = await building; } catch (e) { console.warn('ramadan: could not build', e.message); on = clock.ramadan = false; building = null; return; } }
      if (!on) return;
      built.group.visible = true; built.maeda.set(true); for (const b of built.mb) b.y1 = b.top; lampsExtra.length = 0; built.decor?.set(true); for (const m of built.extras) m.set(true); for (const b of [...built.db, ...built.eb]) b.y1 = b.top;
      say('رمضان كريم', 'Ramadan kareem', 4);
    } else {
      if (run) end('quit'); calm = 0; lampsExtra.length = 0;
      if (built) { built.group.visible = false; built.start.mesh.visible = false; for (const w of built.waiting) w.spot.mesh.visible = false; built.maeda.set(false); built.decor?.set(false); for (const m of built.extras) m.set(false); for (const b of [...built.mb, ...built.db, ...built.eb]) b.y1 = -99; }
      for (const p of P.list || []) if (p.khGone) p.khGone = false;
      for (const s of P.people || []) s.vis = true;
      cap?.classList.remove('on');
    }
  }

  return {
    set, step, draw,
    key(code, down) { if (on && built?.extras.some(m => m.key?.(code, down))) return true; if (run && code === 'KeyX' && down && !Q()) { end('quit'); return true; } return false; },
    reset() { if (run) end('quit'); pend.length = 0; for (const m of built?.extras || []) m.reset(); },
    blur() {},
    get state() { return { on, built: !!built, run: run && { ...run }, lastRun, said, calm, ...Object.fromEntries((built?.extras || []).map(m => [m.name, m.state])), B: built }; },
    // Build everything while the loading screen is still up, hidden and switched off, so the first Y press does not stall the game.
    async prepare() { const t0 = performance.now(); try { built = await (building ||= build()); } catch (e) { console.warn('ramadan: could not build', e.message); building = null; } globalThis.KH_RAMADAN_MS = Math.round(performance.now() - t0); },
    ready: () => building || Promise.resolve(),
  };
}
