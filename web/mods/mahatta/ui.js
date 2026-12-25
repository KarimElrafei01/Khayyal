// Captions over heads (Arabic with English), the little prompt and the timing bar.
import * as THREE from 'three';
const WHO = { boss: 'المعلم · the boss', driver: 'driver', collector: 'التباع · collector', hero: 'you', rider: 'passenger', crowd: '' };
export function makeUI(cam) {
  const css = document.createElement('style'); css.textContent = `#mqs{position:fixed;inset:0;pointer-events:none;z-index:2;overflow:hidden}#mqs>div{position:absolute;left:0;top:0;transform-origin:50% 100%;background:#0c1e2ae8;border:1px solid #ffd58a55;border-radius:11px;padding:4px 11px 6px;text-align:center;color:#fff6e4;font:12px system-ui,sans-serif;white-space:nowrap;display:none}
#mqs small{display:block;opacity:.55;font-size:10px}#mqs i,#mqp i{display:block;font-style:normal;font-size:18px;line-height:1.45;color:#ffd58a;font-family:"Geeza Pro","Noto Naskh Arabic",serif}
#mqp{position:fixed;left:50%;bottom:118px;transform:translateX(-50%);z-index:2;background:#0c1e2aee;border:1px solid #ffd58a66;border-radius:12px;padding:7px 16px;text-align:center;color:#fff6e4;font:13px system-ui,sans-serif;display:none;pointer-events:auto;cursor:pointer;white-space:nowrap}
#mqp kbd{margin-right:8px;border:1px solid #fff7;border-radius:4px;padding:0 6px}#mqp .bar{position:relative;height:9px;width:230px;margin:6px auto 2px;background:#ffffff1c;border-radius:5px;overflow:hidden}#mqp .bar b{position:absolute;top:0;bottom:0;background:#4fd18b99}#mqp .bar u{position:absolute;top:0;bottom:0;width:4px;background:#fff;margin-left:-2px}`;
  document.head.append(css);
  const layer = document.createElement('div'); layer.id = 'mqs'; document.body.append(layer);
  const box = document.createElement('div'); box.id = 'mqp'; const line = document.createElement('div'), ar = document.createElement('i'), bar = document.createElement('div'), zone = document.createElement('b'), mark = document.createElement('u'), note = document.createElement('small'); ar.dir = 'rtl'; bar.className = 'bar'; bar.append(zone, mark); box.append(line, ar, bar, note); document.body.append(box);
  const pool = Array.from({ length: 5 }, () => { const d = document.createElement('div'), s = document.createElement('small'), i = document.createElement('i'), e = document.createElement('span'); i.dir = 'rtl'; i.lang = 'ar'; d.append(s, i, e); layer.append(d); return { d, s, i, e, t: 0, at: null }; });
  const P = new THREE.Vector3(), log = [];
  let shown = '', onTap = null; box.addEventListener('pointerdown', e => { e.stopPropagation(); onTap?.(true); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) box.addEventListener(t, () => onTap?.(false));
  return { log,
    set tap(f) { onTap = f; },
    say(who, a, en, secs, at) { log.push([who, en]); if (log.length > 400) log.shift(); if (!at) return; const b = pool.find(b => b.at === at) || pool.find(b => b.t <= 0) || pool.reduce((m, b) => b.t < m.t ? b : m); b.at = at; b.t = secs; b.who = who; b.s.textContent = WHO[who] ?? who; b.s.style.display = WHO[who] === '' ? 'none' : ''; b.i.textContent = a; b.e.textContent = en; },
    step(dt) { for (const b of pool) if (b.t > 0) b.t -= dt; },
    // p: {key, en, ar, bar: {p, from, to}, note} or null
    prompt(p) { if (!p) { if (shown) { box.style.display = 'none'; shown = ''; } return; } const k = p.key + p.en; if (k !== shown) { shown = k; line.textContent = ''; const kb = document.createElement('kbd'); kb.textContent = p.key; line.append(kb, p.en); ar.textContent = p.ar || ''; box.style.display = 'block'; }
      bar.style.display = p.bar ? '' : 'none'; if (p.bar) { zone.style.left = p.bar.from * 100 + '%'; zone.style.width = (p.bar.to - p.bar.from) * 100 + '%'; mark.style.left = p.bar.p * 100 + '%'; zone.style.background = p.bar.p > p.bar.from && p.bar.p < p.bar.to ? '#8dffb8' : '#4fd18b99'; } note.textContent = p.note || ''; },
    draw(hero) {
      const placed = [];
      for (const b of pool) { let show = b.t > 0 && b.at; if (show) { const at = b.at, van = at.spec; P.set(at.x, van ? at.spec.h + .25 : (at.base ?? 0) + (at.y || 0) + 2.02, at.z); const d = P.distanceTo(cam.position); P.project(cam); show = d < (b.who === 'boss' || b.who === 'collector' ? 34 : 24) && P.z < 1 && Math.abs(P.x) < 1.05 && Math.abs(P.y) < 1.15;
          if (show) { const s = Math.max(.62, Math.min(1, 7 / d)), x = (P.x + 1) / 2 * innerWidth; let y = Math.max(70, (1 - P.y) / 2 * innerHeight); for (const [qx, qy] of placed) if (Math.abs(qx - x) < 170 && Math.abs(qy - y) < 62) y = qy - 64; placed.push([x, y]); b.d.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%) scale(${s.toFixed(2)})`; } }
        b.d.style.display = show ? 'block' : 'none'; } },
    hide() { this.prompt(null); for (const b of pool) { b.t = 0; b.d.style.display = 'none'; } } };
}
