// Finding the way: the route drawn over the round map, and an arrow for the next corner.
import { route } from './nav.js';
const { hypot, sin, cos, atan2, PI } = Math;
const SIZE = 150, RANGE = 105, R = SIZE / 2;   // the same scale as quests/sights/map.js: north up

export function makeGuide(ctx, p) {
  const c = document.createElement('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1); c.width = c.height = SIZE * dpr; c.id = 'shift-route';
  const arrow = document.createElement('div'); arrow.id = 'shift-turn';
  const css = document.createElement('style'); css.textContent = `#shift-route{position:fixed;left:22px;top:max(76px,calc(env(safe-area-inset-top) + 76px));width:${SIZE}px;height:${SIZE}px;border-radius:50%;pointer-events:none}
#shift-turn{position:fixed;left:${22 + SIZE + 10}px;top:max(112px,calc(env(safe-area-inset-top) + 112px));pointer-events:none;background:#0c1e2ae8;border:1px solid #ffc24a88;border-radius:12px;padding:6px 12px;color:#ffc24a;font:600 15px system-ui;display:flex;align-items:center;gap:8px}#shift-turn b{font-size:30px;line-height:1}`;
  document.head.append(css); document.body.append(c, arrow); if (ctx.TEST) c.hidden = arrow.hidden = true;
  const g = c.getContext('2d'); let way = null, forStop = null, t = 0, html = '';
  const show = h => { if (h !== html) { html = h; arrow.innerHTML = h; arrow.style.display = h ? '' : 'none'; } };
  show(''); arrow.style.display = 'none';
  const nearest = () => { let best = 1e9, at = 0; const P = way.pts; for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], x = b.x - a.x, z = b.z - a.z, u = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1))), d = hypot(a.x + x * u - p.x, a.z + z * u - p.z); if (d < best) { best = d; at = i; } } return { d: best, i: at }; };
  return {
    get way() { return way; },
    draw(dt, stop) {
      if ((t -= dt) > 0) return; t = .12; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, SIZE, SIZE);
      if (!stop) { way = null; forStop = null; show(''); return; }
      if (!way || forStop !== stop || nearest().d > 9) { way = route(p.x, p.z, p.yaw, stop); forStop = stop; }
      if (!way) { show(''); return; }
      const map = document.getElementById('qmap'); c.style.display = map && !map.hidden ? '' : 'none';
      const n = nearest(), P = [{ x: p.x, z: p.z }, ...way.pts.slice(n.i + 1)];
      g.save(); g.beginPath(); g.arc(R, R, R - 3, 0, 7); g.clip(); g.lineWidth = 3.5; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#ffc24a'; g.beginPath();
      P.forEach((q, i) => { const x = R + (p.x - q.x) / RANGE * R, y = R + (p.z - q.z) / RANGE * R; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.restore();
      // the next corner still ahead
      let next = null; for (const k of way.turns) { const d = hypot(k.x - p.x, k.z - p.z), ahead = way.pts.slice(n.i).some(q => hypot(q.x - k.x, q.z - k.z) < 12); if (ahead && (!next || d < next.d)) next = { ...k, d }; }
      const end = way.pts[way.pts.length - 2], f = (end.x - p.x) * sin(p.yaw) + (end.z - p.z) * cos(p.yaw), a = way.pts[Math.min(way.pts.length - 1, n.i + 3)], turnBack = Math.abs(atan2(sin(atan2(a.x - p.x, a.z - p.z) - p.yaw), cos(atan2(a.x - p.x, a.z - p.z) - p.yaw))) > PI * .65;
      if (turnBack && hypot(a.x - p.x, a.z - p.z) > 3) show('<b>↶</b> Turn around');
      else if (next && next.d < 130) show(`<b>${next.side === 'right' ? '↱' : '↰'}</b> ${next.side === 'right' ? 'Right' : 'Left'} in ${Math.max(0, Math.round(next.d / 5) * 5)} m`);
      else { const d = hypot(end.x - p.x, end.z - p.z); show(d < 40 ? `<b>⇲</b> Stop at the kerb, ${Math.round(d)} m` : '<b>↑</b> Straight on'); }
    },
    hide() { g.clearRect(0, 0, c.width, c.height); way = null; show(''); },
  };
}
