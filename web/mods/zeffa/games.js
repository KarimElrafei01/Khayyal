// Joining in: dance in the ring (on foot), make the horse dance to the mizmar (mounted), or clear the way. Visible beats, so it plays without sound.
import * as THREE from 'three';
import { pose, mix, ss, cl } from '../../anim.js';
import { makeSpot } from '../quests/spot.js';
import { BEAT } from './clips.js';
const { sin, cos, atan2, hypot, min, max, abs, floor, round, PI } = Math, TAU = PI * 2;
const LANE = [['ArrowLeft', 'KeyA', '←'], ['ArrowDown', 'KeyS', '↓'], ['ArrowUp', 'KeyW', '↑'], ['ArrowRight', 'KeyD', '→']];
const LEAD = 2.4, GOOD = .16, PERFECT = .075;
const DANCE_MOVES = [['تمايل وسقفة', 'Sway and clap'], ['إيدين فوق', 'Arms up'], ['لفة', 'The spin'], ['هزة كتاف', 'Shoulder shake']];
const HORSE_MOVES = [['خطوة عالية', 'High step'], ['سلام بالراس', 'The bow'], ['يقف على رجليه', 'Rear up'], ['لفة الحصان', 'Turn on the spot']];

export function makeGames(ctx, { show, convoy, kit, decor, fx, closure, Q, photo }) {
  const { S, st, H, city } = ctx;
  const spot = makeSpot(S, { x: 0, y: 0, z: 0, r: .6, color: 0xffc23c }), hspot = makeSpot(S, { x: 0, y: 0, z: 0, r: 1.3, color: 0xff6ad5 });
  // the glowing places walk with the procession, so they are tested here rather than with fixed spots
  const at = [new THREE.Vector3(), new THREE.Vector3()]; let stood = 0, armed = true;
  let game = null, done = { dance: false, horse: false, clear: false }, ui = null, msg = null, msgT = 0;

  // ---------- the screen
  function dom() {
    if (ui) return ui;
    const css = document.createElement('style'); css.textContent = `#zf{position:fixed;right:18px;bottom:16px;z-index:6;pointer-events:none;font:700 15px system-ui,sans-serif;color:#fff;text-align:center;text-shadow:0 1px 3px #000}
#zf[hidden],#zfm[hidden]{display:none}#zf .lanes{position:relative;width:296px;height:260px;margin:6px auto 0;background:#140a1ecc;border:2px solid #ffc23c99;border-radius:16px;overflow:hidden}
#zf .lanes i{position:absolute;top:0;bottom:0;width:74px;border-right:1px solid #ffffff1c}#zf .hit{position:absolute;bottom:14px;width:62px;height:46px;border:3px solid #fff9;border-radius:12px;font:700 26px/46px system-ui}
#zf .hit.on{background:#ffc23c88}#zf .note{position:absolute;width:62px;height:46px;border-radius:12px;font:800 28px/46px system-ui;background:#ffc23c;color:#2a1400;text-shadow:none}#zf .line{position:absolute;left:0;right:0;height:2px;background:#ffffff30}
#zf .beat{width:18px;height:18px;border-radius:50%;background:#ffc23c;margin:0 auto}#zf b{font-size:17px}#zf small,#zfm small{display:block;font-weight:500;opacity:.85}
#zfm{position:fixed;left:50%;top:84px;transform:translateX(-50%);z-index:6;pointer-events:none;background:#140a1ee0;border:1px solid #ffc23c88;border-radius:14px;padding:10px 18px;color:#fff;font:700 18px system-ui,sans-serif;text-align:center;max-width:min(560px,92vw)}`; document.head.append(css);
    const box = document.createElement('div'); box.id = 'zf'; box.hidden = true;
    box.innerHTML = '<div class="beat"></div><div class="head"></div><div class="lanes">' + LANE.map((l, i) => `<i style="left:${i * 74}px"></i><div class="hit" style="left:${i * 74 + 3}px">${l[2]}</div>`).join('') + '</div><small>Arrows or WASD on the beat · X to stop</small>';
    msg = document.createElement('div'); msg.id = 'zfm'; msg.hidden = true; document.body.append(box, msg);
    const lanes = box.querySelector('.lanes');
    return ui = { box, lanes, beat: box.querySelector('.beat'), head: box.querySelector('.head'), hits: [...box.querySelectorAll('.hit')], notes: [] };
  }
  function say(ar, en, secs = 4) { dom(); msg.innerHTML = `<div dir="rtl">${ar}</div><small>${en}</small>`; msg.hidden = false; msgT = secs; }

  // ---------- rhythm, shared by dancer and horse
  function chart(n) {
    const out = []; let lane = 1, seed = 17; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let b = 0; b < n; b++) { const t = 2 + b * BEAT * 1.6; lane = (lane + 1 + floor(r() * 3)) % 4; out.push({ t, lane, hit: 0 }); if (b > 9 && b % 4 === 3) out.push({ t: t + BEAT * .8, lane: (lane + 2) % 4, hit: 0 }); }
    return out;
  }
  const bar = on => { const b = document.getElementById('bar'); if (b) b.style.visibility = on ? '' : 'hidden'; };
  function begin(kind) {
    const q = Q(); if (game || q?.now) return false;
    if (q && !q.begin({ id: 'zaffa', title: kind === 'horse' ? 'Horse dance' : 'Dance in the zaffa', quit: () => finish(true) }) && q.now?.id !== 'zaffa') return false;
    dom(); ui.box.hidden = false; bar(false);
    game = { kind, t: 0, notes: chart(24), streak: 0, best: 0, score: 0, move: 0, anim: 0, miss: 0, last: 0, x: kind === 'horse' ? H.x : st.x, z: kind === 'horse' ? H.z : st.z, yaw: kind === 'horse' ? H.yaw : st.yaw, lane: -1, laneT: 9 };
    if (kind === 'dance') { // he turns to the couple, the camera behind and above him, the ring open on its side
      const r = show.st.r; st.yaw = r.yaw + Math.PI; const v = ctx.view; game.view = { dist: v.dist, pitch: v.pitch, up: v.up }; v.yaw = r.yaw; v.dist = 4.6; v.pitch = .42; v.latch = true; if (v.orb !== undefined) v.orb = 0;
      show.st.circle = { x: st.x, z: st.z, a0: r.yaw, clip: (m, i) => m.role === 'bride' ? 'stand_bride' : m.role === 'groom' ? (game?.streak > 5 ? 'cheer' : 'clapHi') : game?.streak > 9 ? (i % 2 ? 'cheer' : 'clapHi') : game?.streak > 4 ? (i % 3 ? 'clapHi' : 'zagh') : 'clap' }; st.vx = st.vz = 0; ctx.go('zdance', .25); say('الدايرة اتعملت! ورينا', 'They have made a ring round you. Show them!', 3); }
    else { show.st.hold = true; say('الحصان بيرقص على المزمار', 'Your horse dances to the mizmar.', 3); }
    return true;
  }
  function finish(quit) {
    const g = game; if (!g) return; game = null; ui.box.hidden = true; bar(true); if (g.view) { Object.assign(ctx.view, g.view); ctx.view.latch = false; } for (const n of ui.notes) { n.el?.remove(); n.el = null; } ui.notes.length = 0;
    show.st.circle = null; show.st.hold = false;
    if (g.kind === 'dance' && st.mode === 'zdance') ctx.go('ground', .3);
    const share = g.score / g.notes.length, q = Q(); if (q?.now?.id === 'zaffa') q.stop(quit ? 'quit' : share >= .55 ? 'won' : 'lost', { title: quit ? 'Stopped' : share >= .55 ? 'Ahsant!' : 'Nearly', text: '' });
    if (quit) return;
    g.result = share; api.last = { kind: g.kind, share: +share.toFixed(2), best: g.best };
    if (share >= .55) { done[g.kind] = true; reward(g.kind === 'horse' ? 70 : 50, g.kind === 'horse' ? 'Your horse danced at a wedding' : 'You danced at a wedding', g.kind === 'horse' ? 'حصانك رقص في الفرح' : 'رقصت في الفرح'); }
    else say('معلش، المرة الجاية أحلى', 'Never mind, next time. Stand in the ring to try again.', 4);
  }
  function reward(money, en, ar) {
    (api.rewards ||= []).push([money, en]);
    const q = Q(); if (q) { q.mem.money = (q.mem.money ?? 100) + money; q.save(); }
    const where = closure.route?.zone || 'nile'; globalThis.KH_REP?.add(where, 4, en, ar);
    say(`شربات وملبس! و ${money} جنيه نقطة`, `Sherbet and sweets, and ${money} pounds. ${en}.`, 5);
    // a shower of petals, and the family's photograph
    for (let i = 0; i < 60; i++) fx.petal(st.x + (Math.random() - .5) * 2, st.base + 2.4 + Math.random(), st.z + (Math.random() - .5) * 2, 0, .2, 0);
    photo.ask(1.6);
  }
  function press(lane) {
    const g = game; if (!g) return; ui.hits[lane].classList.add('on'); setTimeout(() => ui?.hits[lane].classList.remove('on'), 110);
    let best = null; for (const n of g.notes) if (!n.hit && n.lane === lane && abs(n.t - g.t) < GOOD && (!best || abs(n.t - g.t) < abs(best.t - g.t))) best = n;
    if (!best) { g.streak = 0; return; }
    best.hit = 1; const perfect = abs(best.t - g.t) < PERFECT; g.score += 1; g.streak++; g.best = max(g.best, g.streak); g.lane = lane; g.laneT = 0;
    const level = g.streak >= 12 ? 3 : g.streak >= 8 ? 2 : g.streak >= 4 ? 1 : 0, moves = g.kind === 'horse' ? HORSE_MOVES : DANCE_MOVES;
    if (level > g.move) { say(moves[level][0] + '!', 'New move: ' + moves[level][1], 1.6); g.anim = 0; } g.move = level;
    if (perfect) fx.petal((g.kind === 'horse' ? H.x : st.x), (g.kind === 'horse' ? H.base + 1.8 : st.base + 2), (g.kind === 'horse' ? H.z : st.z), 0, 1.4, 0);
  }

  // ---------- the hero's dancing
  const arm = (s, ux, uy, uz, lx, ly, lz, c = .2) => ({ [s + 'ux']: ux, [s + 'uy']: uy, [s + 'uz']: uz, [s + 'lx']: lx, [s + 'ly']: ly, [s + 'lz']: lz, [s + 'c']: c });
  function dancePose() {
    const g = game; if (!g) return pose({});
    const u = g.t / (BEAT * 2), s = sin(TAU * u), s2 = sin(TAU * u * 2), m = g.move, kick = max(0, 1 - g.laneT * 3.5), lane = g.lane;
    const p = { h: .955 + .02 * abs(s2) - .05 * kick * (lane === 1 ? 1 : 0), hx: .07 * s, pr: .12 * s, sr: -.08 * s, sy: .14 * s, np: -.05, Lfx: .16, Rfx: .16, Lfz: .05, Rfz: -.05, Lfy: .2, Rfy: .24, Lik: 0, Rik: 0 };
    if (m === 0) Object.assign(p, arm('L', .5, -.35, .4, -.3, .25 + .15 * s2, .9, .1), arm('R', .5, -.35, .4, -.3, .25 - .15 * s2, .9, .1));
    else if (m === 1) Object.assign(p, arm('L', .65, .55 + .2 * s, .2, -.1 + .2 * s2, 1, .15), arm('R', .65, .55 - .2 * s, .2, -.1 - .2 * s2, 1, .15), { pr: .18 * s2, hx: .09 * s });
    else if (m === 2) Object.assign(p, arm('L', 1, .15, .05, 1, .3, 0), arm('R', 1, .15, .05, 1, -.1, 0), { np: -.1 });
    else Object.assign(p, arm('L', 1, .05, .25, .9, .2, .2), arm('R', 1, .05, .25, .9, .2, .2), { sy: .28 * sin(TAU * u * 4), sr: .07 * sin(TAU * u * 4), sp: -.08 });
    if (kick > 0) { if (lane === 0) Object.assign(p, { hx: p.hx + .12 * kick, pr: p.pr + .2 * kick }, arm('L', 1, .5 * kick, .1, .8, .9, 0)); if (lane === 3) Object.assign(p, { hx: p.hx - .12 * kick, pr: p.pr - .2 * kick }, arm('R', 1, .5 * kick, .1, .8, .9, 0)); if (lane === 2) { p.h += .06 * kick; p.Lfl = .1 * kick; p.kz = 1; } }
    return pose(p);
  }
  ctx.custom.zdance = { free: false, ghost: true, step(dt) { st.vx = st.vz = 0; if (game) { st.x = game.x; st.z = game.z; st.base = city.floor(st.x, st.z, st.base + 1); st.y = 0; } if (game?.move === 2) st.yaw += dt * TAU / (BEAT * 4); return dancePose(); } };

  // the horse: raised steps on the spot, a bow of the head and shoulders, rearing
  function horseDance(dt) {
    const g = game, u = g.t / (BEAT * 2), kick = max(0, 1 - g.laneT * 1.6), m = g.move;
    let pitch = 0, lift = .045 * abs(sin(TAU * u * 2)), v = 1.3;
    if (kick > 0 && g.lane === 1 || m === 1 && (u % 4) > 3) pitch = -.2 * sin(PI * min(1, 1 - kick * .2)) * max(kick, m === 1 ? 1 : 0);
    if (kick > 0 && g.lane === 2) { pitch = (m >= 2 ? .62 : .24) * sin(PI * min(1, g.laneT * 1.6)); v = 0; }
    if (kick > 0 && (g.lane === 0 || g.lane === 3)) { g.turn = (g.lane === 0 ? 1 : -1) * .35 * sin(PI * min(1, g.laneT * 1.6)); } else g.turn = 0;
    H.x = g.x; H.z = g.z; H.v = v + 13 * dt; H.yaw = g.yaw + (g.turn || 0) + (m === 3 ? sin(u * 1.2) * .7 : 0);
    H.pitch = pitch * Math.exp(9 * dt); H.off = (lift + max(0, pitch) * .62) * Math.exp(12 * dt);
  }

  // ---------- where one can join
  function places() {
    const r = show.st.r, s = show.st.s, party = show.st.phase === 'party' || show.st.phase === 'arrive';
    r.w(party ? (r.end === 'tent' ? 0 : -1.2) : 1.7, party ? (r.end === 'tent' ? r.a1 + 4.6 : r.a1 + 3.2) : s + 2.6, at[0]); at[0].y = city.floor(at[0].x, at[0].z, 1);
    r.w(party ? -2.6 : 0, party ? r.a1 - 2.5 : s + 13.5, at[1]); at[1].y = city.floor(at[1].x, at[1].z, 1);
  }
  function step(dt, inp) {
    if (msgT > 0 && (msgT -= dt) <= 0 && msg) msg.hidden = true;
    const on = show.st.phase === 'march' || show.st.phase === 'arrive' || show.st.phase === 'party';
    if (game) {
      if (!on || game.kind === 'horse' && (H.state !== 'ride') || game.kind === 'dance' && st.mode !== 'zdance') { finish(true); return; }
      inp.ix = inp.iz = inp.il = inp.wx = inp.wz = 0;
      game.t += dt; game.laneT += dt;
      for (const n of game.notes) if (!n.hit && game.t > n.t + GOOD) { n.hit = -1; game.streak = 0; game.move = 0; }
      if (game.kind === 'horse') horseDance(dt);
      if (game.t > game.notes[game.notes.length - 1].t + 1) finish(false);
      return;
    }
    if (!on || api.clearing?.()) { stood = 0; return; }
    places();
    const riding = H.state === 'ride', p = at[riding ? 1 : 0], x = riding ? H.x : st.x, z = riding ? H.z : st.z, d = hypot(x - p.x, z - p.z);
    if (d > 2) armed = true;
    const still = d < (riding ? 1.7 : .8) && (riding ? H.v < 1.2 : hypot(st.vx, st.vz) < 1.0) && !Q()?.now && (riding || st.mode === 'ground');
    stood = still && armed ? stood + dt : 0;
    if (stood > .5) { armed = false; stood = 0; const kind = riding ? 'horse' : 'dance'; if (!done[kind]) begin(kind); }
  }
  function draw(dt) {
    const on = !game && (show.st.phase === 'march' || show.st.phase === 'arrive' || show.st.phase === 'party') && !Q()?.now && !api.clearing?.(), riding = H.state === 'ride';
    if (on) places();
    for (const [i, s] of [[0, spot], [1, hspot]]) { const show_ = on && (i === 1) === riding && !done[i ? 'horse' : 'dance']; s.mesh.position.set(at[i].x, at[i].y + .02, at[i].z); s.mesh.visible = show_ && hypot(st.x - at[i].x, st.z - at[i].z) < 40; s.mesh.material.uniforms.t.value += dt; s.mesh.material.uniforms.k.value = .6; s.mesh.material.uniforms.f.value = min(1, stood / .5); }
    if (!game) return;
    const g = game, b = (g.t % BEAT) / BEAT;
    ui.beat.style.transform = `scale(${1.5 - .8 * b})`; ui.beat.style.opacity = 1 - .5 * b;
    const moves = g.kind === 'horse' ? HORSE_MOVES : DANCE_MOVES;
    ui.head.innerHTML = `<b>${moves[g.move][0]}</b> ${moves[g.move][1]} · streak ${g.streak} · ${g.score}/${g.notes.length}`;
    for (const n of g.notes) {
      const dtn = n.t - g.t;
      if (!n.el && dtn < LEAD && !n.hit) { n.el = document.createElement('div'); n.el.className = 'note'; n.el.textContent = LANE[n.lane][2]; n.el.style.left = (n.lane * 74 + 6) + 'px'; ui.lanes.append(n.el); ui.notes.push(n); }
      if (n.el) { n.el.style.top = (200 - dtn / LEAD * 230) + 'px'; if (n.hit || dtn < -.3) { n.el.remove(); n.el = null; } }
    }
  }
  function key(code, down) {
    if (!game) return false;
    const i = LANE.findIndex(l => l[0] === code || l[1] === code);
    if (i >= 0) { if (down) press(i); return true; }
    if (code === 'KeyX') { if (down) finish(true); return true; }
    return code === 'Space' || code === 'KeyG' || code === 'KeyF';
  }
  function reset() { if (game) finish(true); done = { dance: false, horse: false, clear: false }; armed = true; stood = 0; if (msg) msg.hidden = true; }
  const hide = () => { spot.mesh.visible = hspot.mesh.visible = false; };
  const api = { step, draw, key, reset, hide, say, reward, begin, finish, press, at, places, get game() { return game; }, get done() { return done; }, clearing: null, last: null };
  return api;
}
