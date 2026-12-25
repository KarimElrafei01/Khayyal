// Small jobs the boss gives him: shout for a van, bring lost riders to it, push a Suzuki that will not start.
// the town files of the city in use (game.js sets KH_TOWN before the mods load; node tests have none)
const T = `../../${globalThis.KH_TOWN || 'town'}`;
const { BAYS } = await import(`${T}/plan.js`);
import { depart, toWorld, toLocal, laneOf } from './drive.js';
import { L } from './lines.js';
const { hypot, min, max, abs, floor, sin, cos, atan2, PI } = Math;
const KINDS = ['call', 'bring', 'push'];
const LOST = [[-12.6, 113.2], [-15, 131.4], [-23.5, 94], [-55, 116.8], [-44, 93.8], [-33.5, 116.6], [-14, 94.2]];

export function makeJobs(S) {
  const W = S.W, F = S.folk;
  const J = { now: null, offer: null, next: 0, pushing: false, done: 0 };
  const say = (who, l, secs, at) => S.say(who, l, secs, at);
  const nearBoss = () => hypot(W.hero.x - F.boss.x, W.hero.z - F.boss.z) < 2.3 && W.hero.y < .8;
  J.canAsk = () => S.opts.jobs && !J.now && !J.offer && !S.fights.now && !['fee', 'fight', 'held'].includes(F.B.task) && nearBoss();
  const loadingVan = () => S.vans.filter(v => v.mode === 'loading').sort((a, b) => a.n / a.goal - b.n / b.goal)[0];
  J.door = () => { const v = J.now?.van; return v && S.vans.includes(v) ? toWorld(v, -(v.spec.hx + .5), v.spec.door) : null; };
  J.meter = () => { const j = J.now; return j?.kind === 'call' && j.van ? { p: (j.t * .75) % 1, from: .4, to: .64, hits: j.hits, need: 4 } : null; };

  const end = (ok, pay, why) => { const j = J.now; J.now = null; J.pushing = false; if (ok) { say('boss', L.done, 3, F.boss); W.pay(pay, why); J.done++; J.next++; } else { say('boss', L.later, 3, F.boss); J.next++; }
    if (j.lost) for (const a of j.lost) if (!a.gone && (a.kind === 'lost' || a.follow)) { a.kind = 'leave'; a.follow = false; F.leave(a); } W.emit('job', { kind: j.kind, ok }); };

  function begin(kind) {
    if (kind === 'call') { J.now = { kind, t: 0, hits: 0, wait: 0, van: loadingVan() || null }; if (!J.now.van) say('boss', L.none, 3, F.boss); }
    else if (kind === 'bring') { const h = W.hero, spots = [...LOST].filter(p => hypot(p[0] - h.x, p[1] - h.z) > 4).sort((a, b) => hypot(a[0] - h.x, a[1] - h.z) - hypot(b[0] - h.x, b[1] - h.z)).slice(0, 3);
      J.now = { kind, t: 0, got: 0, van: loadingVan() || null, lost: spots.map(([x, z]) => { const a = F.passenger(x, z, 'lost'); a.holds = 'duffel'; a.bag = 'duffel'; return a; }) }; }
    else { const v = J.stall(); if (!v) { J.next++; return begin(KINDS[J.next % 3]); } J.now = { kind, t: 0, van: v, pushed: 0 }; }
    F.bossTask('idle', { t: 4 });
  }
  // a resting Suzuki pulls out and dies in the aisle
  J.stall = () => {
    const ok = v => v.type === 'minivan' && !v.path && (v.mode === 'static' || v.mode === 'wait') && !S.leaning.has(v.bay) && !S.lanes[S.laneKey(v.bay)] && !v.held;
    const v = S.vans.filter(ok).sort((a, b) => hypot(a.x - W.hero.x, a.z - W.hero.z) - hypot(b.x - W.hero.x, b.z - W.hero.z))[0]; if (!v) return null;
    const lane = S.laneKey(v.bay), Ln = laneOf(v.bay); v.path = depart(v.bay, v.type, lane === 'west' ? 45 : 150); v.s = 0; v.hint = 0; v.mode = 'departing'; v.driverIn = true; v.doorWant = 0; if (v.driver) F.seat(v);
    const i = v.path.findIndex(p => abs(p.z - Ln.z) < .03 && abs(atan2(sin(p.yaw - Ln.yaw), cos(p.yaw - Ln.yaw))) < .03); v.stall = v.path[max(0, i)].s + .4; S.lanes[lane] = v; S.navDirty = true; return v;
  };
  J.behind = v => { const [lx, lz] = toLocal(v, W.hero.x, W.hero.z); return abs(lx) < v.spec.hx + .35 && lz < -v.spec.hz + .25 && lz > -v.spec.hz - 1.3 && W.hero.y < .8; };
  J.stalled = (v, dt) => {
    const j = J.now; v.stallT = (v.stallT || 0) + dt; let speed = 0;
    if (j && j.van === v && j.kind === 'push') { J.pushing = J.g && J.behind(v); if (J.pushing) speed = .85; if (J.pushing && !j.said) { j.said = true; say('driver', L.push, 2.5, v); } }
    v.v += max(-2 * dt, min(.9 * dt, speed - v.v)); if (v.v > .01) { const s = v.s + v.v * dt; v.roll += v.v * dt; const P = v.path; let i = v.hint; while (i < P.length - 2 && P[i + 1].s < s) i++; const a = P[i], b = P[i + 1], k = (s - a.s) / (b.s - a.s); v.hint = i; v.x = a.x + (b.x - a.x) * k; v.z = a.z + (b.z - a.z) * k; v.s = s; if (j && j.van === v) j.pushed += v.v * dt; }
    v.brake = 0;
    const started = j && j.van === v && j.pushed >= 4.5, giveUp = v.stallT > 75;
    if (started || giveUp) { v.stall = 0; v.v = max(v.v, 1.6); v.stallT = 0; say('driver', L.started, 2.6, v); if (j && j.van === v) end(started, 20, 'push'); }
  };

  J.update = dt => {
    if (J.offer && ((J.offer.t -= dt) <= 0 || hypot(W.hero.x - F.boss.x, W.hero.z - F.boss.z) > 4.5)) { J.offer = null; if (F.B.task === 'offer') F.bossTask('idle', { t: 2 }); }
    const j = J.now; if (!j) return; j.t += dt;
    if (j.kind === 'call') {
      if (!j.van || !S.vans.includes(j.van) || j.van.mode !== 'loading') { const v = loadingVan(); if (v) { j.van = v; j.t = 0; j.wait = 0; } else if ((j.wait += dt) > 30) end(false); else j.van = null; return; }
      if (j.t > 40) end(false);
    } else if (j.kind === 'bring') {
      if (!j.van || !S.vans.includes(j.van) || j.van.mode !== 'loading') j.van = loadingVan() || null;
      const h = W.hero, door = J.door(); let k = 0;
      for (const a of j.lost) {
        if (a.gone || a.kind === 'pass' || a.kind === 'board') continue;
        if (!a.follow) { if (!a.path) { F.face(a, h.x, h.z, dt, 1.5); F.play(a, 'mq_look'); } continue; }
        k++; const tx = h.x - sin(h.yaw) * (.8 + .7 * k), tz = h.z - cos(h.yaw) * (.8 + .7 * k), d = hypot(a.x - h.x, a.z - h.z);
        a.speed = 1.6; if ((a.re = (a.re || 0) - dt) <= 0 && d > 1.1 + .5 * k) { a.re = .5; F.go(a, tx, tz, { jog: d > 4 }); }
        if (door && hypot(a.x - door[0], a.z - door[1]) < 3.4) { a.follow = false; a.kind = 'pass'; a.van = j.van; (j.van.queue ||= []).unshift(a); j.van.goal = min(j.van.full.length, j.van.goal + 1); a.path = null; j.got++; say('rider', L.good, 1.6, a); W.pay(5, 'bring'); }
      }
      if (j.got >= j.lost.length) end(true, 5, 'bring'); else if (j.t > 120) end(false);
    } else if (j.kind === 'push') { if (!S.vans.includes(j.van)) end(false); else if (j.t > 90) end(false); }
  };

  J.g = false;
  J.key = down => {
    J.g = down; if (!down) return false;
    const j = J.now;
    if (j?.kind === 'call' && j.van) { const m = J.meter(); if (m.p > m.from && m.p < m.to) { j.hits++; say('hero', L.collect(j.van.dest), 1.6, W.hero); W.emit('heroCall', {}); j.van.goal = min(j.van.full.length, j.van.goal + 1); F.joinQueue(j.van, true); if (j.hits >= 4) end(true, 15, 'call'); } else { W.emit('miss', {}); } return true; }
    if (j?.kind === 'bring') { const a = j.lost.find(a => !a.gone && !a.follow && a.kind === 'lost' && hypot(a.x - W.hero.x, a.z - W.hero.z) < 1.8); if (a) { a.follow = true; say('rider', L.follow, 1.8, a); return true; } if (j.lost.some(a => a.follow)) return false; }
    if (j?.kind === 'push' && J.behind(j.van)) return true;
    if (J.offer) { const k = J.offer.kind; J.offer = null; begin(k); return true; }
    if (J.canAsk()) { const kind = KINDS[J.next % 3]; J.offer = { kind, t: 9 }; F.bossTask('offer'); say('boss', kind === 'call' ? L.offerCall : kind === 'bring' ? L.offerBring : L.offerPush, 6, F.boss); return true; }
    return false;
  };
  return J;
}
