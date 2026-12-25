// When a wedding comes, where, and what happens to it.
import * as THREE from 'three';
import { kitMaterial, loadKit } from './kit.js';
import { makeFolk } from './folk.js';
import { ROUTES, makeClosure } from './route.js';
import { makeDecor } from './decor.js';
import { makeFx } from './fx.js';
import { makeConvoy } from './convoy.js';
import { makeShow } from './show.js';
import { makeGames } from './games.js';
import { makeClear } from './clear.js';
import { makePhoto } from './photo.js';

export async function init(ctx) {
  const { S, st, city } = ctx, P = new URLSearchParams(location.search), t0 = performance.now(), cost = {};
  const glow = { value: 0 }, mat = kitMaterial(glow), kit = await loadKit(mat); cost.kit = performance.now() - t0;
  // bodies, clothes and clips are made when the first wedding is announced, not while the game loads
  let games = null, clear = null, photo = null, show = null, building = null, fx = null, decor = null, closure = null;
  const KERB = .16;
  async function build() {
    const t = performance.now();
    closure = await makeClosure(ctx);
    const folk = await makeFolk(S, city.parts.people.assets); decor = makeDecor(S, kit, null, KERB); fx = makeFx(S, kit); const convoy = makeConvoy(S, city.parts.cars, kit);
    show = await makeShow(ctx, { folk, kit, decor, fx, convoy, closure }); show.folk = folk; show.convoy = convoy; const Qc = () => ctx.mods.find(m => m.Q)?.Q;
    photo = makePhoto(ctx, show); games = makeGames(ctx, { show, convoy, kit, decor, fx, closure, Q: Qc, photo }); clear = makeClear(ctx, { show, convoy, kit, games, closure, Q: Qc }); games.clearing = () => clear.active;
    cost.build = performance.now() - t; return show;
  }
  const want = () => building ||= build();
  const Q = () => ctx.mods.find(m => m.Q)?.Q;
  const night = () => +(globalThis.KH_TIME?.night || 0);

  let wait = 100 + Math.random() * 80, forced = /(^|,)now/.test(P.get('zaffa') || '') || P.get('zaffa') === 'now', told = false;
  const zstreet = (P.get('zstreet') || '').toUpperCase();
  const READY = ['A', 'B', 'C'];   // streets that come by themselves; &zstreet= tries any
  const inView = (x, z) => { const c = ctx.cam, v = new THREE.Vector3(x, 1.2, z).project(c); return v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.2 && Math.hypot(x - st.x, z - st.z) < 70; };
  function pickStreet() {
    if (zstreet) return ROUTES.find(r => r.id === zstreet);
    const o = {}, ok = ROUTES.filter(r => READY.includes(r.id)).map(r => { const d = r.dist(st.x, st.z); r.w(0, r.a0, o); return { r, d, seen: inView(o.x, o.z) }; }).filter(q => forced || q.d > 12 && q.d < 150 && !q.seen);
    ok.sort((a, b) => a.d - b.d); return ok[forced ? 0 : Math.floor(Math.random() * Math.min(2, ok.length))]?.r;
  }
  async function begin(r) {
    await want(); if (show.st.phase !== 'off') return;
    show.start(r); told = false;
  }
  function end() { games?.reset(); clear?.reset(); photo?.reset(); games?.hide(); if (show && show.st.phase !== 'off') show.stop(); wait = 480 + Math.random() * 240; }

  // over, or giving way: they walk off (into the hall, up the pavement), and are gone only where he is not looking
  const seen = (x, z) => { const v = new THREE.Vector3(x, 1.2, z).project(ctx.cam); return v.z < 1 && Math.abs(v.x) < 1.08 && Math.abs(v.y) < 1.25 && Math.hypot(x - st.x, z - st.z) < 130; };
  function leave() { if (!show || show.st.phase === 'off' || show.st.phase === 'leave') return; games?.reset(); clear?.reset(); games?.hide(); show.leave(seen); if (show.st.phase === 'off') end(); }
  function step(dt, inp) {
    const q = Q();
    if (!show || show.st.phase === 'off') {
      if (!forced && q?.now) return;
      // a wedding is an evening thing: by day the wait runs at a third of the pace
      if (!forced && (wait -= dt * (night() > .25 ? 1 : .35)) > 0) return;
      const r = pickStreet(); if (!r) { wait = 20; return; }
      forced = false; wait = 1e9; begin(r); return;
    }
    // something else has begun: the wedding gives way at once
    if (q?.now && q.now.id !== 'zaffa') leave();
    if (show.st.phase === 'leave') { if (!api.hidden) { if (show.update(dt)) end(); else show.solids(); } return; }
    if (show.st.phase === 'off') return;
    if (!api.hidden) show.update(dt, () => { const o = {}; show.st.r.w(0, show.st.s, o); return !inView(o.x, o.z) || Math.hypot(o.x - st.x, o.z - st.z) > 22 || P.has('zaffa'); });
    if (show.st.phase === 'failed') { end(); wait = 60; return; }
    if (show.st.phase === 'march' && !told) { told = true; q?.say?.('في زفة! تعالى افرح معاهم', 'A wedding procession on ' + show.st.r.en + '. Come and join!', 6); }
    if (api.hidden) return;
    games.step(dt, inp); clear.step(dt); show.solids();
    // over: once the party has gone on for a while and he is not there to see it
    if (show.st.phase === 'party' && show.st.partyT > 50) { const o = {}; show.st.r.w(0, show.st.r.a1, o); const d = Math.hypot(o.x - st.x, o.z - st.z); if (d > 60 || d > 30 && !inView(o.x, o.z) || show.st.partyT > 420) leave(); }
  }
  function after(dt) { closure?.after(dt); }
  let barOff = false; const bar = on => { if (!on && !barOff) return; barOff = on; const b = document.getElementById('bar'), v = on ? 'hidden' : ''; if (b && b.style.visibility !== v) b.style.visibility = v; }; // the dance has its own keys on screen
  function draw(dt, snap) {
    bar(Q()?.now?.id === 'zaffa');
    if (!show || show.st.phase === 'off') return;
    if (api.hidden !== api.wasHidden) { api.wasHidden = api.hidden; for (const g of [show.folk.group, show.props, decor.group, fx.group, ctx.S.getObjectByName('zaffa-convoy')]) if (g) g.visible = !api.hidden && !(show.st.phase === 'gather' && g !== decor.group); }
    if (api.hidden) return;
    glow.value = night();
    if (api.cam) { const [p, l, f = 40] = api.cam; ctx.cam.position.set(...p); ctx.cam.lookAt(...l); ctx.cam.fov = f; ctx.cam.updateProjectionMatrix(); ctx.cam.updateMatrixWorld(); }
    show.draw(dt, night(), ctx.cam); decor.draw(dt, night()); if (show.st.phase !== 'gather') { fx.update(dt, night()); show.convoy.lights(night()); }
    games.draw(dt); clear.draw(dt); photo.draw(dt);
  }
  const api = { ctx, cam: null, begin: id => begin(ROUTES.find(r => r.id === id)), end, leave, want, ROUTES, get show() { return show; }, get closure() { return closure; }, cost, kit };
  window.KH_ZAFFA = api;
  // traffic proof (?test): 60 s of city traffic round the wedding, then 30 s after it is gone. KH_ZAFFA.want() first.
  function traffic({ sim }) {
    const r = ROUTES.find(q => q.id === (api.testRoute || 'A')), out = { street: r.id }, o = {};
    r.w(5.6, r.a0 - 12, o); st.x = o.x; st.z = o.z; st.base = city.floor(o.x, o.z, 1); sim(8);
    const moving = () => (city.parts.cars.dynamic || []).filter(c => !c.zaffa && c.h > 0 && Math.abs(c.y || 0) < 2);
    const inStretch = c => { const q = r.local(c.x, c.z); return q.a > r.lo && q.a < r.hi && Math.abs(q.l) < 4; };
    out.carsInStretchBefore = moving().filter(inStretch).length;
    show.start(r); let t = 0; while (show.st.phase === 'gather' && t < 90) { sim(.5); t += .5; }
    out.clearedAfter_s = t; if (show.st.phase !== 'march') return { ...out, failed: show.st.phase };
    let hits = 0, walkerHits = 0, near = 99, samples = 0, queued = 0, inside = 0, own = 0;
    const hit = (c, m) => { const dx = m.x - c.x, dz = m.z - c.z, s = Math.sin(c.yaw), k = Math.cos(c.yaw), lx = dx * k - dz * s, lz = dx * s + dz * k; return Math.hypot(Math.max(0, Math.abs(lx) - c.hx), Math.max(0, Math.abs(lz) - c.hz)); };
    for (let i = 0; i < 300; i++) {
      sim(.2); samples++;
      const people = show.cast.filter(m => m.p.vis && m.role !== 'rider'), cars = moving();
      for (const c of cars) { if (inStretch(c)) inside++; for (const m of people) { const d = hit(c, m); near = Math.min(near, d); if (d < .22) hits++; } }
      for (const c of show.convoy.list) for (const m of people) if (hit(c.dyn, m) < .1) own++;
      for (const p of city.parts.people.list) if (p.onRoad && p.vis !== false && inStretch(p)) for (const m of people) if (Math.hypot(p.x - m.x, p.z - m.z) < .45) walkerHits++;
      queued = Math.max(queued, cars.filter(c => r.dist(c.x, c.z) < 25 && !inStretch(c) && Math.hypot(c.vx, c.vz) < .3).length);
    }
    Object.assign(out, { samples, vehiclePersonOverlaps: hits, nearestVehicle_m: +near.toFixed(2), walkerOverlaps: walkerHits, convoyOverlaps: own, vehicleSamplesInStretch: inside, maxStoppedNearEnds: queued, phaseAtEnd: show.st.phase });
    show.stop(); const seen = new Set(); let back = -1;
    for (let i = 0; i < 150; i++) { sim(.2); for (const c of moving()) if (inStretch(c) && Math.hypot(c.vx, c.vz) > 1) { if (back < 0) back = +(i * .2).toFixed(1); seen.add(c); } }
    Object.assign(out, { trafficBackAfter_s: back, carsThroughStretchIn30s: seen.size });
    return out;
  }
  const key = (code, down) => !show || show.st.phase === 'off' ? false : clear.key(code, down) || games.key(code, down);
  Object.defineProperties(api, { games: { get: () => games }, clear: { get: () => clear }, photo: { get: () => photo } });
  return { step, after, draw, key, reset() { end(); }, zaffa: api, tests: [c => JSON.stringify(traffic(c))] };
}
