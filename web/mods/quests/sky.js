// Do not touch the ground: from the Nile promenade to the great gate of the old city on cables, roofs, balconies, poles and car roofs.
// Road, lane, pavement, garden or river under his feet for more than 0.4 s ends the try; G starts again from the last roof at once.
import { ROUTE, START, GOAL, ROOFS } from './sky/route.js';
import { makeTests } from './sky/tests.js';

const LIMIT = .4;

export async function make(ctx, Q) {
  const { st, city, H } = ctx, { hypot, min, max, round } = Math;
  const legs = ROUTE.slice(1).map(([x, z], i) => { const [ax, az] = ROUTE[i]; return { ax, az, x, z, len: hypot(x - ax, z - az) }; });
  const total = legs.reduce((n, l) => n + l.len, 0);
  // metres still to go along the route from where he is
  function left(px, pz) {
    let best = 1e9, out = total, after = total;
    for (const l of legs) { const dx = l.x - l.ax, dz = l.z - l.az, k = max(0, min(1, ((px - l.ax) * dx + (pz - l.az) * dz) / (l.len * l.len))), d = hypot(px - l.ax - dx * k, pz - l.az - dz * k); after -= l.len; if (d < best) { best = d; out = after + l.len * (1 - k); } }
    return out;
  }
  const R = { t: 0, touch: 0, armed: false, roof: 0, again: 0, shown: -1, warn: -1, lostT: 0, bar: -1 };

  const el = (id, css) => { const e = document.createElement('div'); e.id = id; e.style.cssText = css; Q.box.append(e); return e; };
  const edge = el('qskyedge', 'inset:0;box-shadow:inset 0 0 110px 34px #ff5a2acc;opacity:0;transition:none');
  const bar = el('qskybar', 'left:50%;top:96px;transform:translateX(-50%);width:240px;height:6px;border-radius:3px;background:#0c1e2ae0;overflow:hidden;opacity:0'), fill = document.createElement('i');
  fill.style.cssText = 'display:block;height:100%;width:100%;transform-origin:left;background:linear-gradient(90deg,#1090ff,#7fffe6)'; bar.append(fill);

  const goal = Q.beacon({ x: GOAL.x, y: GOAL.y, z: GOAL.z, h: 30, r: .7 }), mark = Q.beacon({ x: 0, y: 0, z: 0, color: 0x1090ff, h: 10, r: .5 });
  goal.set(false); mark.set(false);
  const running = () => Q.now?.id === 'sky';
  const feet = () => st.base + st.y;
  const under = (x, z) => { const s = city.surface(x, z); return s === 'road' || s === 'lane' ? 0 : s === 'river' ? -3.2 : .15; };
  const low = () => st.riding ? H.y < .3 : feet() < under(st.x, st.z) + .45;
  const where = () => R.roof ? ROOFS[R.roof - 1] : null;

  function showMark() { const c = ROOFS[R.roof]; mark.set(!!c); if (c) mark.move(c.x, c.y, c.z); }
  function hideAll() { goal.set(false); mark.set(false); edge.style.opacity = 0; bar.style.opacity = 0; R.warn = -1; }
  function begin(roof, t) {
    Q.begin({ id: 'sky', title: 'Do not touch the ground', quit: hideAll });
    Object.assign(R, { t, roof, touch: 0, armed: false, again: 0, bar: -1, shown: -1 });
    const c = where();
    if (c) { ctx.go('ground', .1); Q.put(c.x, c.z, c.yaw, c.y + .2); R.armed = true; } else Q.put(START.x, START.z, START.yaw);
    goal.set(true); showMark(); bar.style.opacity = 1;
    Q.say(c ? `From roof ${roof}` : 'Do not touch the ground', c ? 'Hold E to swing on' : 'Hold E to swing. R pulls you to a ledge.', 2.5);
  }
  const place = Q.place({ id: 'sky', title: 'Do not touch the ground', text: `From the Nile to the old city's great gate, ${round(total)} m, never on the ground.`, action: 'Start', x: START.x, z: START.z, start: () => begin(0, 0) });

  function lose(why) {
    R.lostT = R.t; const roof = R.roof;
    Q.stop('lost', { title: why, text: roof ? `G: again from roof ${roof}` : 'G: try again' }); R.again = 12;
  }

  const api = {
    step(dt) {
      if (R.again > 0 && !Q.now) R.again -= dt;
      if (!running()) return;
      R.t += dt;
    },
    after(dt) {
      if (!running()) return;
      const y = feet(), down = low();
      if (!R.armed) {
        if (y > under(st.x, st.z) + 1.6) R.armed = true;
        else if (hypot(st.x - START.x, st.z - START.z) > 14) return lose('Start in the air');
      } else { R.touch = down ? R.touch + dt : 0; if (R.touch > LIMIT) return lose(city.surface(st.x, st.z) === 'river' ? 'Into the river' : 'Touched the ground'); }
      const c = ROOFS[R.roof];
      if (c && hypot(st.x - c.x, st.z - c.z) < c.reach && y > 3) { R.roof++; showMark(); Q.say(`Roof ${R.roof} of ${ROOFS.length}`, 'A new try starts from here', 1.8); }
      // on the gate, its towers, or just above them
      if (st.x > GOAL.x0 && st.x < GOAL.x1 && st.z > GOAL.z0 && st.z < GOAL.z1 && y > GOAL.y - 1.2 && y < GOAL.y + 8) {
        const t = +R.t.toFixed(2), was = Q.best('sky');
        Q.stop('won', { score: t, title: 'The great gate  ' + Q.fmt(t), text: was === undefined ? 'Never touched the ground.' : t < was ? `${(was - t).toFixed(1)} s faster than your best.` : `Your best is ${Q.fmt(was)}.` });
        return;
      }
      // the edge of the screen warns: falling fast near the ground, then harder while he is on it
      const gap = y - under(st.x, st.z), w = !R.armed ? 0 : down ? 1 : st.mode === 'air' && st.vy < -3 && gap < 4.5 ? round((4.5 - gap) / 4.5 * 8) / 10 : 0;
      if (w !== R.warn) { R.warn = w; edge.style.opacity = w; }
    },
    draw() {
      if (!running()) return;
      Q.target(GOAL);
      // the clock and the way left, rewritten only when what they show changes
      const m = round(left(st.x, st.z)), key = Math.floor(R.t * 10) * 1000 + m;
      if (key !== R.shown) { R.shown = key; const best = Q.best('sky'); Q.hud(Q.fmt(R.t), `${m} m to the great gate` + (best === undefined ? '' : ` · best ${Q.fmt(best)}`)); }
      const k = round(max(0, min(1, 1 - m / total)) * 200); if (k !== R.bar) { R.bar = k; fill.style.transform = `scaleX(${k / 200})`; }
    },
    key(code, down) {
      if (!down || code !== 'KeyG' || Q.now || R.again <= 0) return false;
      begin(R.roof, R.lostT); return true;
    },
    reset() { hideAll(); R.again = 0; R.roof = 0; }
  };
  api.tests = makeTests(ctx, Q, { R, begin, left, total, place });
  return api;
}
