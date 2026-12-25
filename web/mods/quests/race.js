// Rooftop race: three courses of light rings, flown mostly on the cables. Best time and ring times are kept.
import * as THREE from 'three';
import { COURSES } from './race/courses.js';
import { makeRings } from './race/rings.js';
import { makeTests } from './race/tests.js';

const MARGIN = 1.8, BODY = 1; // generous: this far outside the hoop still counts; the point of him that is judged, above his feet

export async function make(ctx, Q) {
  const { S, cam, st, city, actor } = ctx, { hypot, atan2, min, ceil, abs } = Math, rings = makeRings(S), V = new THREE.Vector3();
  const R = { c: null, k: 0, t: 0, count: 0, since: 0, idle: 0, offer: false, missed: false, prev: new THREE.Vector3(), splits: [], again: null, againT: 0, shown: -1 };
  const fmt = Q.fmt, PENALTY = 3;
  const courses = COURSES.map(c => {
    const list = c.rings.map(([x, y, z, r = 2.75, hint]) => ({ x, y, z, r, hint, nx: 0, ny: 0, nz: 1 }));
    // each hoop faces the path: from the one before to the one after, mostly level
    list.forEach((q, i) => { const a = list[i - 1] || { x: c.start[0], y: 1, z: c.start[1] }, b = list[i + 1] || q, ux = b.x - a.x, uy = (b.y - a.y) * .35, uz = b.z - a.z, l = hypot(ux, uy, uz) || 1; q.nx = ux / l; q.ny = uy / l; q.nz = uz / l; });
    const medals = [['Gold', ceil(c.bot * 1.15)], ['Silver', ceil(c.bot * 1.4)], ['Bronze', ceil(c.bot * 1.9)]], line = medals.map(([n, s]) => n + ' ' + fmt(s).slice(0, -2)).join(' · ');
    return { ...c, rings: list, medals, line };
  });
  const places = courses.map(c => Q.place({ id: c.id, title: 'Rooftop race: ' + c.name, text: `${c.rings.length} rings. ${c.line}.`, action: 'Race', x: c.start[0], z: c.start[1], start: () => start(c) }));

  const running = () => R.c && Q.now?.id === R.c.id;
  const yawTo = (x, z, q) => atan2(q.x - x, q.z - z);
  const hero = out => out.set(st.x, st.base + st.y + BODY, st.z);
  const clear = () => { rings.hide(); R.c = null; R.offer = false; };
  function refresh() { rings.show(R.c.rings[R.k], R.c.rings[R.k + 1]); R.missed = false; }
  function start(c) {
    Q.begin({ id: c.id, title: 'Rooftop race: ' + c.name, quit: why => { R.again = c; R.againT = why === 'won' || why === 'lost' ? 10 : 0; clear(); } });
    Object.assign(R, { c, k: 0, t: 0, misses: 0, count: 3.0001, since: 0, idle: 0, offer: false, splits: [], againT: 0, shown: -1 });
    Q.put(c.start[0], c.start[1], yawTo(c.start[0], c.start[1], c.rings[0]));
    hero(R.prev); refresh(); Q.say('3', c.line, 1);
  }
  // back to the last ring passed; the clock keeps running
  function back() {
    const c = R.c, q = R.k ? c.rings[R.k - 1] : { x: c.start[0], y: 1, z: c.start[1] };
    ctx.go('ground', .1); Q.put(q.x, q.z, yawTo(q.x, q.z, c.rings[R.k]), q.y); hero(R.prev); R.offer = false; R.since = R.idle = 0; R.missed = false;
  }
  function passed(q) {
    const c = R.c, n = c.rings.length; rings.pass(q); ctx.burst(V.set(q.x, q.y, q.z), 8, 2.5); R.splits.push(+R.t.toFixed(2)); R.k++; R.since = R.idle = 0; R.offer = false;
    if (R.k === n) return finish();
    const best = Q.mem.race?.[c.id];
    if (R.k % 3 === 0) { const b = best?.[R.k - 1]; if (b !== undefined) { const d = R.t - b; Q.say((d <= 0 ? '-' : '+') + abs(d).toFixed(1) + ' s', d <= 0 ? 'ahead of your best' : 'behind your best', 1.6); } else Q.say(fmt(R.t), `${R.k} of ${n} rings`, 1.4); }
    refresh();
  }
  // flying past a ring costs 3 s and the race goes on: turning back in the air would only break the flow
  function miss(q) { R.t += PENALTY; R.misses++; const last = R.k === R.c.rings.length - 1; rings.pass(q); R.splits.push(+R.t.toFixed(2)); R.k++; R.since = R.idle = 0; R.offer = false; if (last) return finish(); Q.say('+3 s', 'Missed a ring', 1.2); refresh(); }
  function finish() {
    const c = R.c, t = +R.t.toFixed(2), m = c.medals.find(([, s]) => t <= s), was = Q.best(c.id), better = was === undefined || t < was;
    if (better) { (Q.mem.race ||= {})[c.id] = R.splits.slice(); }
    const diff = was === undefined ? '' : better ? `${(was - t).toFixed(1)} s faster than before. ` : `${(t - was).toFixed(1)} s behind your best. `;
    Q.stop('won', { score: t, title: (m ? m[0] + '  ' : 'Finished  ') + fmt(t), text: `${R.misses ? R.misses + ' missed, ' + R.misses * PENALTY + ' s added. ' : ''}${diff}${c.line}. Press G to race again.` });
  }
  // did the way from a to b go through the hoop?
  function through(q, a, b) {
    const da = (a.x - q.x) * q.nx + (a.y - q.y) * q.ny + (a.z - q.z) * q.nz, db = (b.x - q.x) * q.nx + (b.y - q.y) * q.ny + (b.z - q.z) * q.nz;
    if (hypot(b.x - q.x, b.y - q.y, b.z - q.z) < q.r * .75) return 1;
    if (da * db > 0 || da === db) return 0;
    const k = da / (da - db), off = hypot(a.x + (b.x - a.x) * k - q.x, a.y + (b.y - a.y) * k - q.y, a.z + (b.z - a.z) * k - q.z);
    return off <= q.r + MARGIN ? 1 : da < 0 && off < 18 ? -1 : 0; // -1: he went past it
  }
  const now = new THREE.Vector3();
  const api = {
    get ring() { return R.c ? R.c.rings[R.k] : null; }, get passed() { return R.c ? R.k : 0; },
    step(dt) {
      if (R.againT > 0 && !Q.now) R.againT -= dt;
      if (!running()) return;
      if (R.count > 0) {
        const a = ceil(R.count); R.count -= dt; const b = ceil(R.count);
        if (b !== a) b > 0 ? Q.say(String(b), R.c.line, 1) : Q.say('Go!', 'E swings. R pulls you to a ledge.', 1.2);
        return;
      }
      R.t += dt; R.since += dt; R.idle = hypot(st.vx, st.vz, st.vy) < 1.5 ? R.idle + dt : 0; R.offer = R.idle > 8 || R.since > 15;
    },
    after() {
      if (!running()) return;
      if (R.count > 0) { // he waits on the line for the count
        const [x, z] = R.c.start; if (st.mode !== 'ground') { ctx.go('ground', .1); st.y = 0; } st.x = x; st.z = z; st.vx = st.vz = st.vy = 0; st.base = city.floor(x, z, 1); actor.position.set(x, st.base + st.y, z); hero(R.prev); return;
      }
      const q = R.c.rings[R.k]; hero(now);
      const hit = now.distanceToSquared(R.prev) < 16 ? through(q, R.prev, now) : 0; R.prev.copy(now);
      if (hit > 0) passed(q); else if (hit < 0) miss(q);
      else { const n = R.c.rings[R.k + 1]; if (n && hypot(now.x - n.x, now.y - n.y, now.z - n.z) < n.r + MARGIN) miss(q); } // cut a corner: already at the ring after
    },
    draw(dt) {
      rings.draw(dt);
      if (!running()) return;
      // the clock, rewritten only when what it shows changes
      const key = (R.count > 0 ? 0 : Math.floor(R.t * 10)) * 100 + R.k * 2 + R.offer;
      if (key !== R.shown) { R.shown = key; Q.hud(fmt(R.count > 0 ? 0 : R.t), R.offer ? 'G: back to the last ring · X: give up' : `Ring ${R.k + 1} of ${R.c.rings.length} · ${R.c.line}`); }
      // the marker only shows when the next ring is hard to see: out of view, far away, or missed
      const q = R.c.rings[R.k]; V.set(q.x, q.y, q.z); const far = V.distanceTo(cam.position) > 75; V.project(cam);
      Q.target(R.missed || far || V.z > 1 || abs(V.x) > .85 || abs(V.y) > .75 ? q : null);
    },
    key(code, down) {
      if (!down || code !== 'KeyG') return false;
      if (running()) { if (R.offer) back(); return true; }
      if (!Q.now && R.againT > 0 && R.again) { R.againT = 0; start(R.again); return true; }
      return false;
    },
    reset() { clear(); R.againT = 0; }
  };
  api.tests = makeTests(ctx, Q, { R, courses, places, start, rings });
  return api;
}
