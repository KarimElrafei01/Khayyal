// The captions, the way-finding and the manners of the compound's guards. No fighting on their side and nothing to fail: they ask, he answers or leaves.
import { Y } from './compound-kit.js';
const { hypot, floor, atan2, sin, cos } = Math;

export const LINES = {
  ask: ['على فين يا فندم؟', 'Where are you heading, sir?'], reply: ['رايح أزور صاحبي', 'Visiting a friend'], radio: ['يا ريس، في ضيف على البوابة', 'Control, a visitor at the gate'],
  pass: ['اتفضل يا فندم، نورت', 'Go ahead, sir. Welcome'], back: ['أهلاً بيك تاني', 'Welcome back'], notice: ['لو سمحت يا فندم، تيجي معايا على البوابة؟', 'Excuse me, sir, would you come with me to the gate?'],
  ok: ['ماشي، يلا', 'All right, let us go'], follow: ['اتفضل معايا', 'This way, please'], remind: ['يا فندم، من فضلك البوابة من هنا', 'Sir, the gate is this way, please'],
  struck: ['إيه ده يا فندم! اهدى من فضلك', 'What was that, sir! Calm down, please'], thanks: ['شكراً لذوقك يا فندم', 'Thank you for your patience, sir'], gone: ['يا ريس، الراجل مشي', 'Control, the man has left'],
};

export function captions() {
  const css = document.createElement('style'); css.textContent = `#cg{position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:2;background:#0c1e2aee;border:1px solid #7fffe655;border-radius:12px;padding:10px 20px;text-align:center;color:#eafcff;font:14px system-ui,sans-serif;min-width:260px;max-width:90vw;display:none}
#cg small{display:block;opacity:.6;font-size:11px}#cg i{display:block;font-style:normal;font-size:23px;line-height:1.5;color:#7fffe6;font-family:"Geeza Pro","Noto Naskh Arabic",serif}#cg button{margin-top:7px;background:#12384a;color:#eafcff;border:1px solid #7fffe655;border-radius:8px;padding:6px 12px;font:13px system-ui;cursor:pointer}#cg kbd{margin-right:8px;border:1px solid #fff5;border-radius:4px;padding:0 6px}`;
  document.head.append(css); const box = document.createElement('div'); box.id = 'cg'; const who = document.createElement('small'), ar = document.createElement('i'), en = document.createElement('span'), btn = document.createElement('button'); ar.dir = 'rtl'; ar.lang = 'ar'; box.append(who, ar, en, btn); document.body.append(box);
  let t = 0, on = null; const hide = () => { box.style.display = 'none'; on = null; t = 0; };
  btn.addEventListener('pointerdown', e => { e.stopPropagation(); api.answer(); });
  const api = { log: [], get asking() { return !!on; }, get text() { return box.style.display === 'none' ? '' : who.textContent + ' | ' + en.textContent + (on ? ' | G' : ''); },
    say(key, speaker = 'Guard', secs = 4, reply, then) { const l = LINES[key]; who.textContent = speaker; ar.textContent = l[0]; en.textContent = l[1]; on = then || null; t = secs; btn.style.display = reply ? '' : 'none'; if (reply) { btn.innerHTML = ''; const k = document.createElement('kbd'); k.textContent = 'G'; btn.append(k, LINES[reply][1] + ' · ' + LINES[reply][0]); } box.style.display = 'block'; api.log.push(key); },
    answer() { if (!on) return false; const f = on; hide(); f(); return true; },
    step(dt) { if (t > 0 && (t -= dt) <= 0) hide(); }, hide };
  return api;
}

// a metre grid of the compound, for walking round walls, houses, the water and hedges
export function navGrid(solid, lagoon) {
  const x0 = 183, z0 = -158, W = 133, H = 90 + 32, free = new Uint8Array(W * H); let ready = false;
  const build = () => { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = x0 + i, z = z0 + j; free[j * W + i] = !solid.still(x, z, .3) && !lagoon(x, z, 1.2) ? 1 : 0; } ready = true; };
  const cell = (x, z) => [Math.max(0, Math.min(W - 1, Math.round(x - x0))), Math.max(0, Math.min(H - 1, Math.round(z - z0)))];
  const nearest = ([i, j]) => { for (let r = 0; r < 6; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const u = i + a, v = j + b; if (u >= 0 && v >= 0 && u < W && v < H && free[v * W + u]) return v * W + u; } return -1; };
  const clear = (ax, az, bx, bz) => { const n = Math.ceil(hypot(bx - ax, bz - az) / .5); for (let k = 0; k <= n; k++) { const i = cell(ax + (bx - ax) * k / n, az + (bz - az) * k / n); if (!free[i[1] * W + i[0]]) return false; } return true; };
  function path(ax, az, bx, bz) { if (!ready) build(); const s = nearest(cell(ax, az)), g = nearest(cell(bx, bz)); if (s < 0 || g < 0) return null;
    const from = new Int32Array(W * H).fill(-1), cost = new Float32Array(W * H).fill(1e9), open = [[0, s]]; cost[s] = 0; from[s] = s; const gx = g % W, gz = floor(g / W);
    while (open.length) { let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k; const [, c] = open[bi]; open[bi] = open[open.length - 1]; open.pop(); if (c === g) break;
      const cx = c % W, cz = floor(c / W); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const u = cx + a, v = cz + b; if (u < 0 || v < 0 || u >= W || v >= H) continue; const n = v * W + u; if (!free[n] || a && b && (!free[cz * W + u] || !free[v * W + cx])) continue; const d = cost[c] + (a && b ? 1.414 : 1); if (d < cost[n]) { cost[n] = d; from[n] = c; open.push([d + hypot(u - gx, v - gz), n]); } } }
    if (from[g] < 0) return null; const pts = []; for (let c = g; c !== s; c = from[c]) pts.push([x0 + c % W, z0 + floor(c / W)]); pts.reverse();
    const out = []; let at = [ax, az], i = 0; while (i < pts.length) { let j = pts.length - 1; while (j > i && !clear(at[0], at[1], pts[j][0], pts[j][1])) j--; out.push(pts[j]); at = pts[j]; i = j + 1; } return out; }
  return { path, clear: (a, b, c, d) => { if (!ready) build(); return clear(a, b, c, d); } };
}
