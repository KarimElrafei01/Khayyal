// The small round map: north (+z) up, so screen x = -world x and screen y = -world z. Streets are drawn once from plan.js.
import * as PLAN from '../../../town/plan.js';
import { ROADS, LANES, SQUARE, RIVER, LOTS, PLAY } from '../../../town/plan.js';
const SIZE = 150, RANGE = 105, S = 1.3; // metres from the middle to the rim; pixels per metre of the base picture
const X0 = -430, X1 = 352, Z0 = -200, Z1 = 245, BX = x => (X1 - x) * S, BY = z => (Z1 - z) * S;

function base() {
  const c = document.createElement('canvas'); c.width = (X1 - X0) * S; c.height = (Z1 - Z0) * S; const g = c.getContext('2d');
  const rect = (x0, x1, z0, z1, col) => { g.fillStyle = col; g.fillRect(BX(x1), BY(z1), (x1 - x0) * S, (z1 - z0) * S); };
  rect(X0, X1, Z0, Z1, '#10283a');
  rect(Math.max(X0, RIVER.x0), RIVER.x1, Z0, Z1, '#0b4566'); rect(RIVER.x1, -137.5, Z0, Z1, '#3b607a');
  rect(SQUARE.x0, SQUARE.x1, SQUARE.z0, SQUARE.z1, '#1f5560');
  for (const l of LANES) { if (l.axis === 'z') rect(l.c - l.w, l.c + l.w, l.a, l.b, '#35566d'); else rect(l.a, l.b, l.c - l.w, l.c + l.w, '#35566d'); }
  for (const r of ROADS) { const a = r.a - r.walk * .6, b = r.b + r.walk * .6; if (r.axis === 'z') rect(r.c - r.walk, r.c + r.walk, a, b, '#3b607a'); else rect(a, b, r.c - r.walk, r.c + r.walk, '#3b607a'); }
  for (const r of ROADS) { if (r.axis === 'z') rect(r.c - r.road, r.c + r.road, r.a, r.b, '#5d86a0'); else rect(r.a, r.b, r.c - r.road, r.c + r.road, '#5d86a0'); }
  for (const l of LOTS) { if (l.style === 'gate') continue; const d = .5, col = l.style === 'palace' || l.style === 'grandmosque' || l.style === 'mosque' ? '#3b7f8c' : l.style === 'infill' ? '#1a374d' : '#22455e'; rect(l.x0 + d, l.x1 - d, l.z0 + d, l.z1 - d, col); }
  const N = PLAN.NC; if (N) { const box = (o, col) => rect(o.x0, o.x1, o.z0, o.z1, col); // New Cairo and the hill have no ordinary lots
    box(N.compound, '#1f5560'); for (const o of [N.mall, ...N.offices, N.cafes, N.south, N.north]) box(o, '#22455e'); box(N.plaza, '#3b607a'); box(N.fuel, '#7a4632'); const H = PLAN.HILL; if (H) { rect(H.x0, H.x1, H.z0, 36, '#2b3a44'); rect(H.x0, H.x1, 50, H.z1, '#2b3a44'); } }
  return c;
}

export function makeMap(ctx) {
  const { st, view, TEST } = ctx, B = base(), c = document.createElement('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
  c.id = 'qmap'; c.width = c.height = SIZE * dpr; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Map of the city. Key N shows or hides it.');
  const css = document.createElement('style'); css.textContent = `#qmap{position:fixed;left:22px;top:max(76px,calc(env(safe-area-inset-top) + 76px));width:${SIZE}px;height:${SIZE}px;border-radius:50%;pointer-events:none;box-shadow:0 4px 18px #0006}#qmap[hidden]{display:none}@media (max-width:699px){#qmap{display:none}}`; document.head.append(css); document.body.append(c); if (TEST) c.hidden = true;
  const g = c.getContext('2d'), R = SIZE / 2;
  let wait = 0, on = true;
  const arrow = (x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -8); g.lineTo(5.5, 6); g.lineTo(0, 3); g.lineTo(-5.5, 6); g.closePath(); g.fillStyle = '#fff'; g.strokeStyle = '#06121c'; g.lineWidth = 2; g.stroke(); g.fill(); g.restore(); };
  // a mark at a world place; far ones stick to the rim
  const spot = (x, z, fill, shape, rim) => { let dx = (st.x - x) / RANGE * R, dy = (st.z - z) / RANGE * R; const d = Math.hypot(dx, dy), m = R - 8; if (d > m) { if (!rim) return; dx *= m / d; dy *= m / d; } const px = R + dx, py = R + dy; g.beginPath();
    if (shape === 'dot') g.arc(px, py, 3.2, 0, 7); else if (shape === 'eye') { g.moveTo(px, py - 5); g.lineTo(px + 4.5, py); g.lineTo(px, py + 5); g.lineTo(px - 4.5, py); g.closePath(); } else g.arc(px, py, 5, 0, 7);
    g.lineWidth = 2; g.strokeStyle = '#06121c'; g.stroke(); g.fillStyle = fill; g.fill(); };
  return {
    canvas: c,
    set show(v) { on = v; if (!TEST) c.hidden = !v; wait = 0; }, get show() { return on; },
    test() { c.hidden = false; on = true; wait = 0; },
    // o = { places, views (found view points), target, kite (metres to the nearest one, or Infinity), time }
    draw(dt, o) {
      wait -= dt; if (c.hidden || wait > 0) return; wait = .1; if (window.innerWidth < 700) return;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, SIZE, SIZE); g.save(); g.beginPath(); g.arc(R, R, R - 1, 0, 7); g.clip();
      g.fillStyle = '#10283a'; g.fillRect(0, 0, SIZE, SIZE);
      const k = R / RANGE / S; g.drawImage(B, R - BX(st.x) * k, R - BY(st.z) * k, B.width * k, B.height * k);
      // where the camera looks
      const h = Math.atan2(Math.sin(view.yaw), -Math.cos(view.yaw)); // screen angle from "up" of the view direction
      g.fillStyle = '#7fffe62e'; g.beginPath(); g.moveTo(R, R); g.arc(R, R, 34, h - Math.PI / 2 - .5, h - Math.PI / 2 + .5); g.closePath(); g.fill();
      for (const p of o.places) if (p.on && !p.sight) spot(p.x, p.z, '#1090ff', 'dot', false);
      for (const v of o.views) spot(v.at[0], v.at[2], '#ffd27a', 'eye', true);
      if (o.target) spot(o.target.x, o.target.z, '#7fffe6', 'ring', true);
      const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw); arrow(R, R, Math.atan2(-fx, fz));
      g.restore();
      g.lineWidth = 2; g.strokeStyle = '#7fffe655'; g.beginPath(); g.arc(R, R, R - 1.5, 0, 7); g.stroke();
      if (o.kite < 40) { const p = .5 + .5 * Math.sin(o.time * 4.2); g.lineWidth = 2 + 3 * p; g.strokeStyle = `rgba(255,210,122,${.35 + .55 * p})`; g.beginPath(); g.arc(R, R, R - 3, 0, 7); g.stroke(); }
      // north tick and the key that hides the map
      g.fillStyle = '#dff3fbcc'; g.beginPath(); g.moveTo(R, 4); g.lineTo(R + 4, 11); g.lineTo(R - 4, 11); g.closePath(); g.fill();
      g.fillStyle = '#0c1e2ae6'; g.strokeStyle = '#ffffff30'; g.lineWidth = 1; g.beginPath(); g.roundRect(SIZE - 18, SIZE - 17, 16, 15, 4); g.fill(); g.stroke(); g.fillStyle = '#7fffe6'; g.font = '600 10px ui-monospace,Menlo,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', SIZE - 10, SIZE - 9);
    }
  };
}
