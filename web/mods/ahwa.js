// The ahwa on the square and match night there. ?mods=quests,rep,ahwa (&match=now starts the match at once; with daytime it starts at sunset).
// town/ahwa.js builds the place, mods/ahwa/life.js its people, mods/ahwa/play.js what he can do there, town/ahwa-tv.js the broadcast.
// Everything is asleep and hidden when he is more than FAR metres away; the city's solve/floor/ray then cost four comparisons more.
import * as THREE from 'three';
const { sin, cos, PI, min, max, abs, hypot } = Math, FAR = 90, rtl = t => '\u200f' + t + '\u200f';

export async function init(ctx) {
  const t0 = performance.now(), T = `../${globalThis.KH_TOWN || 'town'}`, { st, city, cam, view, custom } = ctx;
  if (!city?.town) return {};
  const opt = async (path, fn) => { try { return await fn(await import(path)); } catch (e) { console.warn('ahwa: ' + path + ' ' + e.message); return null; } };
  const [{ makeAhwa, ROOM, AREA, SCREEN, DOOR, NASBA }, { makeAhwaPeople, CLIPS, SMOKE, smokeAt }, { makeTv }, { makeLife }, { makePlay }, { KERB }] =
    await Promise.all([import(T + '/ahwa.js'), import(T + '/ahwa-people.js'), import(T + '/ahwa-tv.js'), import('./ahwa/life.js'), import('./ahwa/play.js'), import(T + '/plan.js')]);
  const Q = ctx.mods.find(m => m.Q)?.Q || null;
  // nothing is made until he is within NEAR metres, and then a piece per frame, out of sight, so that nothing stalls
  const NEAR = 120, root = new THREE.Group(); root.name = 'ahwa-root'; root.visible = false; ctx.S.add(root);
  const pause = () => new Promise(r => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 100); });
  let A = null, S = null, F = null, tv = null, K = null, life = null, play = null, spotM = null, built = false, building = null; // (asleep until the first step)
  async function build() {
    const t1 = performance.now(), took = api.debug.took = {}; let mark = t1; const lap = n => { took[n] = Math.round(performance.now() - mark); mark = performance.now(); };
    await pause(); [S, F] = await Promise.all([opt(T + '/ahwa-shisha.js', m => m.makeShisha({ light: city.LIGHT })), opt(T + '/ahwa-furniture.js', m => m.makeFurniture({ renderer: ctx.R }))]); lap('models');
    await pause(); A = await makeAhwa(root, { F, S, pause }); if (S) root.add(S.group); lap('place');
    await pause(); tv = makeTv({}); F?.tv.setPicture(tv.texture); F?.tvBig.setPicture(tv.texture); lap('tv');
    const assets = city.parts.people?.assets; K = assets ? await makeAhwaPeople(root, assets, { pause }) : null; lap('bodies');
    if (K) {
      await pause(); life = makeLife({ ctx, A, K, S, ROOM, DOOR, NASBA, SCREEN, SMOKE, smokeAt, say, KB: KERB, root, tv, heroSeat: () => play?.seat }); lap('people');
      await pause(); play = makePlay({ ctx, A, F, S, K, life, KB: KERB, say, CLIPS, SMOKE, smokeAt, Q });
      for (const m of new Set([...(F?.materials.slice(0, 1) || []), ...K.materials])) A.lamp(m);
      spotM = (await import('./quests/spot.js')).makeSpot(ctx.S, { x: 16.2, y: KERB, z: -98.4, r: .3, color: 0xff4a3c }); lap('play');
    }
    await pause(); try { root.visible = true; const p = ctx.R.compileAsync?.(root, cam, ctx.S); root.visible = false; await p; } catch (e) { console.warn('ahwa: compile ' + e.message); } lap('shaders');
    Object.assign(api.debug, { A, F, S, K, life, play, tv, buildMs: Math.round(performance.now() - t1) }); built = true;
  }

  // ---------- his body and the furniture: added to what the city already stops him with
  const X0 = AREA.x0 - 1.5, X1 = AREA.x1 + 1.5, Z0 = AREA.z0 - 1.5, Z1 = AREA.z1 + 1.5, solve0 = city.solve, floor0 = city.floor, ray0 = city.ray;
  city.solve = (x, z, r, y0, y1) => {
    const o = solve0(x, z, r, y0, y1);
    if (o.x < X0 || o.x > X1 || o.z < Z0 || o.z > Z1) return o;
    if (!built) return o;
    for (let it = 0; it < 2; it++) for (const b of A.colliders) {
      if (b.y0 > y1 || b.y1 < y0 + .42) continue;
      const nx = min(b.x1, max(b.x0, o.x)), nz = min(b.z1, max(b.z0, o.z)), dx = o.x - nx, dz = o.z - nz, d2 = dx * dx + dz * dz; if (d2 >= r * r) continue;
      if (d2 > 1e-9) { const d = Math.sqrt(d2); o.x = nx + dx / d * r; o.z = nz + dz / d * r; }
      else { const a = o.x - b.x0, c = b.x1 - o.x, e = o.z - b.z0, g = b.z1 - o.z, m = min(a, c, e, g); if (m === a) o.x = b.x0 - r; else if (m === c) o.x = b.x1 + r; else if (m === e) o.z = b.z0 - r; else o.z = b.z1 + r; }
      o.hit = b;
    }
    return o;
  };
  city.floor = (x, z, y, r = .16) => {
    let f = floor0(x, z, y, r);
    if (!built || x < X0 || x > X1 || z < Z0 || z > Z1) return f;
    for (const b of A.colliders) if (b.y1 <= y + .42 && b.y1 > f && x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) f = b.y1;
    return f;
  };
  city.ray = (ax, ay, az, bx, by, bz, pad = .18) => {
    let best = ray0(ax, ay, az, bx, by, bz, pad);
    if (!built || max(ax, bx) < X0 || min(ax, bx) > X1 || max(az, bz) < Z0 || min(az, bz) > Z1) return best;
    const d = [bx - ax, by - ay, bz - az], o = [ax, ay, az];
    for (const b of A.colliders) { if (b.x1 - b.x0 < .8 && b.z1 - b.z0 < .8) continue; let t0 = 0, t1 = best, ok = true;
      for (let i = 0; i < 3 && ok; i++) { const lo = i === 0 ? b.x0 - pad : i === 1 ? b.y0 : b.z0 - pad, hi = i === 0 ? b.x1 + pad : i === 1 ? b.y1 + pad : b.z1 + pad; if (abs(d[i]) < 1e-9) { if (o[i] < lo || o[i] > hi) ok = false; } else { let p = (lo - o[i]) / d[i], q = (hi - o[i]) / d[i]; if (p > q) [p, q] = [q, p]; t0 = max(t0, p); t1 = min(t1, q); if (t0 > t1) ok = false; } }
      if (ok && t0 > 0) best = min(best, t0); }
    return best;
  };

  // ---------- speech: one small bubble over whoever talks
  const bubbles = [], V = new THREE.Vector3();
  if (!ctx.TEST) { const s = document.createElement('style'); s.textContent = '.ahwasay{position:fixed;z-index:25;pointer-events:none;transform:translate(-50%,-100%);background:rgba(255,246,228,.95);color:#2a170a;border:1px solid #a8702c;border-radius:12px;padding:5px 10px;text-align:center;font:700 15px "Geeza Pro",system-ui;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,.35)}.ahwasay small{display:block;font:600 11px system-ui;opacity:.7}'; document.head.append(s); }
  function say(who, ar, en, sec = 2.4) {
    if (ctx.TEST || !who || who.hidden || hypot(who.x - st.x, who.z - st.z) > 14) return;
    let b = bubbles.find(b => b.who === who);
    if (!b) { if (bubbles.length >= 2) return; const el = document.createElement('div'); el.className = 'ahwasay'; document.body.append(el); b = { who, el }; bubbles.push(b); }
    b.el.replaceChildren(document.createTextNode(rtl(ar)), Object.assign(document.createElement('small'), { textContent: en })); b.t = sec; api.lastSaid = [ar, en];
  }
  function bubblesDraw(dt) {
    for (let i = bubbles.length - 1; i >= 0; i--) { const b = bubbles[i]; b.t -= dt; const w = b.who; w.lips?.(V); V.y += .34; V.project(cam);
      if (b.t <= 0 || w.hidden) { b.el.remove(); bubbles.splice(i, 1); continue; }
      const show = V.z < 1 && abs(V.x) < 1.05 && abs(V.y) < 1.05 && !(play?.sit && play.sit.h.kind !== 'order');
      b.el.style.display = show ? '' : 'none'; if (show) { b.el.style.left = (V.x + 1) / 2 * innerWidth + 'px'; b.el.style.top = max(46, (1 - V.y) / 2 * innerHeight) + 'px'; }
    }
  }

  // ---------- match night
  const listeners = [], emit = (type, data) => { for (const f of listeners) f({ type, ...data }); };
  let on = false, endT = 0, cheerT = 0, goalT = 0, goalPaid = false, autoT = 150, day = null;
  const match = {
    get on() { return on; }, get minute() { return tv?.minute ?? 0; }, get score() { return tv ? [...tv.score] : [0, 0]; },
    start() { if (on || !built || !life) return false; on = true; endT = 0; tv.kickoff(); life.setMatch(true); emit('start'); Q?.say(rtl('ليلة الماتش!'), 'Match night at the ahwa: the Eagles against the Waves', 3.5); return true; },
    stop() { if (!on) return; on = false; tv.stop(); life.setMatch(false); life.stopCars(0); life.carsStep(0); autoT = 300; emit('end'); },
    goal(team = 0) { if (on) tv.goal(team); },
    listen(f) { listeners.push(f); return () => { const i = listeners.indexOf(f); if (i >= 0) listeners.splice(i, 1); }; },
  };
  globalThis.KH_MATCH = match;

  // his cheer: G near the screen during the match
  let cheer = null;
  custom.ahwacheer = { free: true, step(dt, inp) { st.vx = st.vz = st.vy = 0; if (!cheer) return ctx.P.stand; if (inp?.il > .1 && cheer.t > .4) { cheer = null; ctx.go('ground', .25); return ctx.P.stand; } const c = CLIPS[cheer.clip]; return c.f((cheer.t / c.dur) % 1, 1); } };
  const inCrowd = () => on && st.x > X0 - 3 && st.x < X1 + 3 && st.z > Z0 - 6 && st.z < Z1 && !play?.sit && (st.mode === 'ground' || st.mode === 'ahwacheer') && !st.riding && !Q?.now;
  const paid = () => { if (goalT > 0 && !goalPaid) { goalPaid = true; globalThis.KH_REP?.add('downtown', 2, 'You cheered with the whole square', 'شجعت مع الميدان كله'); emit('cheer'); } };
  function doCheer() {
    if (!inCrowd()) return false;
    cheer = { t: 0, clip: goalT > 0 ? 'jump' : 'cheer' }; ctx.go('ahwacheer', .2);
    paid();
    return true;
  }
  const btn = ctx.button?.('ahwacheer', 'G', 'شجّع · Cheer', () => doCheer()); if (btn) btn.style.display = 'none';

  function onTv(e) {
    life.onTv(e); emit(e.type, { team: e.team, score: [...tv.score] });
    if (e.type === 'goal' && e.team === 0) { goalT = 7; goalPaid = false; if (inCrowd() && !ctx.TEST) Q?.say(rtl('جووول!  دوس G وشجّع'), 'GOAL! Press G and cheer with them', 4); }
    if (e.type === 'full') endT = 14;
    if (e.type === 'end') endT = .1;
  }

  let time = 0, awake = false, forced = new URLSearchParams(location.search).get('match') === 'now' ? 1.2 : 0, shown = false;
  const hero = { x: 0, y: 0, z: 0 }, cost = { ms: 0 };
  const distance = () => hypot(max(AREA.x0 - st.x, 0, st.x - AREA.x1), max(AREA.z0 - st.z, 0, st.z - AREA.z1));
  let dist = 0, off = false;
  const api = {
    match, say,
    step(dt) {
      dist = distance(); goalT -= dt; if (!building && dist < NEAR) building = build().catch(e => console.warn('ahwa: ' + e.message + ' ' + e.stack)); awake = built && !off && dist < FAR;
      // when it starts by itself: at sunset if the city has a clock, else every few minutes
      const clock = globalThis.KH_TIME;
      if (built && forced > 0 && (forced -= dt) <= 0) match.start();
      if (!on) { if (clock) { const h = clock.hour; if (h >= 18.2 && h < 22 && day !== 'evening') { day = 'evening'; if (awake) match.start(); else day = null; } else if (h < 18.2 && h > 5) day = null; } else if ((autoT -= dt) <= 0) { if (awake) match.start(); autoT = 30; } }
      if (on && dist >= FAR) match.stop();   // (not on 'off', which is only for measuring)
      if (!awake) { if (play?.sit) play.leave(true); return; }
      if (cheer) { cheer.t += dt; if (st.mode !== 'ahwacheer') cheer = null; else if (cheer.t > 2.6) { cheer = null; ctx.go('ground', .3); } }
      play?.step(dt);
      if (spotM && !on && spotM.step(dt, st, !play?.sit && st.mode === 'ground' && !st.riding && !Q?.now)) match.start();
      if (on && endT > 0 && (endT -= dt) <= 0) match.stop();
    },
    key(code, down) {
      if (!awake) return false;
      if (code === 'KeyG' && down && on && goalT > 0 && play?.sit?.h.match) { play.clapSeated(); paid(); return true; }
      if (play?.key(code, down)) return true;
      if (code === 'KeyG' && down && inCrowd()) return doCheer();
      return false;
    },
    draw(dt) {
      if (built) root.visible = awake;
      if (spotM) { const d = hypot(st.x - 16.2, st.z + 98.4), a = max(0, min(1, (6.2 - d) / 2)), m = spotM.mesh.material; if (!m.uniforms.a) { m.uniforms.a = { value: 0 }; m.fragmentShader = m.fragmentShader.replace('uniform float t, k, f;', 'uniform float t, k, f, a;').replace('min(o, .95)', 'min(o, .95) * a'); m.needsUpdate = true; } m.uniforms.a.value = a; spotM.draw(dt, st, awake && !on && !play?.sit && a > .01); }
      if (!awake) { if (shown) { play?.reset(); for (const b of bubbles.splice(0)) b.el.remove(); if (btn) btn.style.display = 'none'; shown = false; } return; }
      shown = true; const c0 = performance.now(); time += dt;
      hero.x = st.x; hero.y = st.base + st.y + 1.55; hero.z = st.z;
      const events = tv.update(dt, dist < 45); if (on) for (const e of events) onTv(e);
      A.update(globalThis.KH_TIME?.night ?? .25, time, on);
      if (life) { play.boardsStep(dt, on); life.update(dt, time, hero, dist); K.update(dt); play.draw(dt, time); }
      F?.update(cam, dt); S?.update(dt, time, cam);
      bubblesDraw(dt);
      if (btn) btn.style.display = inCrowd() && goalT > 0 ? '' : 'none';
      cost.ms += (performance.now() - c0 - cost.ms) * .02;
    },
    blur() {},
    reset() { play?.reset(); match.stop(); cheer = null; },
    // for measuring: everything of the ahwa out of the picture and asleep
    set off(v) { off = v; }, get off() { return off; },
    debug: { cost, buildMs: 0, get built() { return built; } },
  };
  api.debug.initMs = Math.round(performance.now() - t0);
  return api;
}
