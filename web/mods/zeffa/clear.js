// Clearing the way: something left in the road, a driver who has lost patience, a car creeping in. Get all three sorted in time.
import * as THREE from 'three';
import { makeSpot } from '../quests/spot.js';
const { sin, cos, hypot, min, max, abs, PI } = Math;
const REPLIES = [
  { ar: 'دقيقتين يا باشا، وتعالى خد كوباية شربات', en: 'Two minutes, sir. Come and have a glass of sherbet.', ok: true },
  { ar: 'ارجع ورا، مفيش مرور', en: 'Back up, nobody gets through.', ok: false },
  { ar: 'زمّر كمان، يمكن يسمعوك', en: 'Honk louder, maybe they will hear you.', ok: false },
];
export function makeClear(ctx, { show, convoy, kit, games, closure, Q }) {
  const { S, st, city } = ctx;
  const start = makeSpot(S, { x: 0, y: 0, z: 0, r: .6, color: 0x49ffb0 }), mark = makeSpot(S, { x: 0, y: 0, z: 0, r: .7, color: 0x49ffb0 });
  const P = new THREE.Vector3(), O = { x: 0, z: 0 };
  let run = null, stood = 0, armed = true, used = false, box = null;
  const zone = () => closure.route?.zone;
  const put = (m, x, z) => { m.mesh.position.set(x, city.floor(x, z, 1) + .02, z); };
  const glow = (m, dt, on) => { m.mesh.visible = on && hypot(st.x - m.mesh.position.x, st.z - m.mesh.position.z) < 60; const u = m.mesh.material.uniforms; u.t.value += dt; u.k.value = .7; };
  function panel(html) { if (!box) { box = document.createElement('div'); box.style.cssText = 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:6;background:#0c1e14ee;border:1px solid #49ffb088;border-radius:14px;padding:12px 18px;color:#fff;font:600 15px system-ui,sans-serif;text-align:center;max-width:min(560px,94vw);pointer-events:none;white-space:normal'; document.body.append(box); } box.hidden = !html; const bar = document.getElementById('bar'); if (bar && (html || box.used)) bar.style.visibility = html ? 'hidden' : ''; box.used = !!html; if (html && box.dataset.h !== html) { box.innerHTML = html; box.dataset.h = html; } }

  function begin() {
    const q = Q(); if (run || q?.now || show.st.phase !== 'march') return false;
    q?.begin({ id: 'zaffa', title: 'Clear the way', quit: () => finish(false, true) });
    const r = show.st.r, s = show.st.s; show.st.hold = true;
    // 1: a barrier left across the middle of the road
    r.w(.3, min(r.hi - 6, s + 15), O); const thing = kit.lod('barrier', 12, 34); thing.position.set(O.x, 0, O.z); thing.rotation.y = r.yaw + .5; S.add(thing);
    // 2: a driver waiting at the far end, hooting; 3: one creeping in past the other barrier
    const waiting = convoy.extra(0x2a3f6a), creeper = convoy.extra(0xb88a2a);
    const c2 = { car: waiting, a: r.hi + 3.4, l: 1.7 }, c3 = { car: creeper, a: r.hi - 1, l: -1.7, v: 1.15, stopped: false, back: false };
    run = { t: 90, thing, thingA: min(r.hi - 6, s + 15), thingL: .3, c2, c3, delay: 12, done: [false, false, false], asking: false, honk: 0 };
    games.say('وسّعوا السكة للزفة!', 'Clear the way for the wedding: the barrier, the driver, and the car coming in.', 4);
    return true;
  }
  function finish(win, quit) {
    const g = run; if (!g) return; run = null; used = true; show.st.hold = false; panel('');
    S.remove(g.thing); for (const c of [g.c2, g.c3]) if (c.car) convoy.drop(c.car);
    const D = city.parts.cars?.dynamic; if (D) for (const c of [g.c2, g.c3]) { const i = D.indexOf(c.car?.dyn); if (i >= 0) D.splice(i, 1); }
    const q = Q(); if (q?.now?.id === 'zaffa') q.stop(quit ? 'quit' : win ? 'won' : 'lost', { title: quit ? 'Stopped' : win ? 'The way is clear!' : 'Out of time', text: '' }); api.last = { win, quit: !!quit };
    if (win) games.reward(60, 'You cleared the way for a wedding', 'وسّعت السكة للزفة');
    else if (!quit) games.say('الزفة اتأخرت شوية', 'The wedding is running a little late.', 4);
  }
  // where he must stand for what is left to do (the nearest one)
  function tasks(r) {
    const g = run, L = [];
    if (!g.done[0]) { r.w(g.thingL, g.thingA - 1.1, O); L.push({ k: 0, x: O.x, z: O.z, say: 'G: push the barrier aside · شيل الحاجز' }); }
    if (!g.done[1]) { r.w(g.c2.l - 1.5, g.c2.a, O); L.push({ k: 1, x: O.x, z: O.z, say: 'G: talk to the driver · كلّم السواق' }); }
    if (!g.done[2] && g.delay <= 0) { r.w(g.c3.l, g.c3.a - 3.4, O); L.push({ k: 2, x: O.x, z: O.z, say: 'G: stop him · وقّفه', r: 1.4 }); }
    L.sort((a, b) => hypot(st.x - a.x, st.z - a.z) - hypot(st.x - b.x, st.z - b.z));
    return L;
  }
  function act() {
    const g = run; if (!g) return false;
    const t = tasks(show.st.r)[0]; if (!t || hypot(st.x - t.x, st.z - t.z) > (t.r || 1.3)) return false;
    if (t.k === 0) { g.done[0] = true; g.slide = 0; games.say('تسلم إيدك', 'Barrier moved.', 2); }
    else if (t.k === 1) { g.asking = true; }
    else { g.done[2] = true; g.c3.stopped = true; games.say('اقف! بيرجع', 'He stops and backs out.', 2.5); }
    return true;
  }
  function answer(i) {
    const g = run; if (!g?.asking) return false; g.asking = false;
    if (REPLIES[i].ok) { g.done[1] = true; games.say('ماشي يا عم، ألف مبروك', 'All right then. Congratulations to them!', 3); }
    else { g.t -= 10; games.say('إيه الأسلوب ده!', 'He is angrier now. Try again, gently.', 3); }
    return true;
  }
  function step(dt) {
    if (!run) {
      const on = show.st.phase === 'march' && !used && !games.game && !Q()?.now;
      if (!on) { stood = 0; return; }
      const r = show.st.r; r.w(-3.1, show.st.s + 12.5, O); put(start, O.x, O.z); const d = hypot(st.x - O.x, st.z - O.z); if (d > 2) armed = true;
      stood = d < .8 && armed && st.mode === 'ground' && hypot(st.vx, st.vz) < 1 ? stood + dt : 0; if (stood > .5) { armed = false; stood = 0; begin(); }
      return;
    }
    const g = run, r = show.st.r;
    if (show.st.phase !== 'march') { finish(false, true); return; }
    g.t -= dt; g.delay -= dt;
    if (g.done[0] && g.slide < 1) { g.slide = min(1, g.slide + dt * .8); r.w(.3 + 3.4 * g.slide, g.thingA, O); g.thing.position.set(O.x, 0, O.z); g.thing.rotation.y = r.yaw + .5 + g.slide; }
    // the waiting driver: hoots; once calmed he reverses away
    if ((g.honk -= dt) <= 0 && !g.done[1]) { g.honk = 1.6 + Math.random() * 2; ctx.snd?.('honk', { x: g.c2.car?.x, z: g.c2.car?.z, g: .6 }); }
    if (g.done[1]) g.c2.a = min(r.hi + 30, g.c2.a + dt * 1.8);
    const c = g.c3;
    if (g.delay <= 0) { if (c.stopped) c.a = min(r.hi + 30, c.a + dt * 2.2); else { const near = hypot(st.x - (c.car?.x ?? 1e5), st.z - (c.car?.z ?? 1e5)) < 2.6; if (!near && c.a > show.st.s + 14) c.a -= c.v * dt; } }
    else c.a = r.hi + 8;
    for (const [q, yaw, v] of [[g.c2, r.yaw + PI, g.done[1] ? -1.8 : 0], [c, r.yaw + PI, c.stopped ? -2.2 : c.v]]) if (q.car) { r.w(q.l, q.a, O); convoy.place(q.car, O.x, O.z, yaw, v, dt); q.car.car.visible = !(q === c && g.delay > 0) && q.a < r.hi + 29; const D = city.parts.cars?.dynamic; if (D && !D.includes(q.car.dyn) && q.car.car.visible) D.push(q.car.dyn); }
    const list = tasks(r), t = list[0];
    if (g.done.every(Boolean) && g.slide >= 1) { finish(true); return; }
    if (g.t <= 0) { finish(false); return; }
    if (t) put(mark, t.x, t.z);
    const left = `${g.done.filter(Boolean).length}/3 · ${Math.ceil(g.t)}s`;
    if (g.asking) panel(`<b dir="rtl">السواق: أنا واقف من ساعة!</b><div>Driver: “I have been standing here for an hour!”</div>` + REPLIES.map((q, i) => `<div style="margin-top:8px;text-align:left"><b>${i + 1}</b> &nbsp;<bdi dir="rtl">${q.ar}</bdi><div style="font-weight:400;opacity:.85;margin-left:18px">${q.en}</div></div>`).join(''));
    else panel(`<b>${left}</b>  ${t && hypot(st.x - t.x, st.z - t.z) < (t.r || 1.3) ? t.say : 'Go to the green ring'}  ·  X to give up`);
  }
  function draw(dt) { const on = !run && show.st.phase === 'march' && !used && !games.game && !Q()?.now; glow(start, dt, on); glow(mark, dt, !!run); }
  function key(code, down) {
    if (!run) return false;
    if (code === 'KeyG') return down ? act() || true : true;
    if (run.asking && /^(Digit|Numpad)[123]$/.test(code)) { if (down) answer(+code.slice(-1) - 1); return true; }
    if (code === 'KeyX') { if (down) finish(false, true); return true; }
    return false;
  }
  function reset() { if (run) finish(false, true); used = false; armed = true; panel(''); start.mesh.visible = mark.mesh.visible = false; }
  const api = { step, draw, key, reset, begin, act, answer, tasks: () => run ? tasks(show.st.r) : [], get run() { return run; }, get active() { return !!run; }, last: null };
  return api;
}
