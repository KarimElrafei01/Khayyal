// The big map. North (+z) up like the small one, so screen x = -world x. Drawn once; pins are real buttons on top.
import { CATS, ICON, places } from './places.js';
import { way, length } from './way.js';
const PLAN = await import(`../../${globalThis.KH_TOWN}/plan.js`);
const { hypot, min, max, atan2, sin, cos, round } = Math, X0 = -430, X1 = 470, Z0 = -200, Z1 = 240, S = 2.6, W = X1 - X0, H = Z1 - Z0;
const rtl = s => '\u2067' + s + '\u2069', svg = (k, c = 'currentColor') => `<svg viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;

function base() {
  const c = document.createElement('canvas'); c.width = W * S; c.height = H * S; const g = c.getContext('2d'), BX = x => (X1 - x) * S, BY = z => (Z1 - z) * S, { ROADS, LANES, SQUARE, RIVER, LOTS, MAWQAF, NC, HILL } = PLAN;
  const rect = (x0, x1, z0, z1, col, r = 0) => { g.fillStyle = col; g.beginPath(); g.roundRect(BX(x1), BY(z1), (x1 - x0) * S, (z1 - z0) * S, r * S); g.fill(); };
  rect(X0, X1, Z0, Z1, '#0f2433'); rect(RIVER.x0, RIVER.x1, Z0, Z1, '#0d4d74');
  g.strokeStyle = '#ffffff10'; g.lineWidth = 2; for (let z = Z0 + 8; z < Z1; z += 17) for (let x = RIVER.x0 + 14 + (z * 7 % 23); x < RIVER.x1 - 20; x += 46) { g.beginPath(); g.moveTo(BX(x), BY(z)); g.quadraticCurveTo(BX(x + 5), BY(z + 3), BX(x + 10), BY(z)); g.stroke(); }
  rect(RIVER.x1, -137.5, -178, 148, '#33566c'); rect(-309.6, RIVER.x0, -178, 52, '#33566c');
  if (HILL) rect(HILL.x0, HILL.x1, HILL.z0, HILL.z1, '#3a3f3c', 10);
  for (const r of ROADS) if (!r.elev) { const a = r.a - r.walk * .6, b = r.b + r.walk * .6; r.axis === 'z' ? rect(r.c - r.walk, r.c + r.walk, a, b, '#33566c') : rect(a, b, r.c - r.walk, r.c + r.walk, '#33566c'); }
  for (const l of LANES) l.axis === 'z' ? rect(l.c - l.w, l.c + l.w, l.a, l.b, '#46626f') : rect(l.a, l.b, l.c - l.w, l.c + l.w, '#46626f');
  rect(SQUARE.x0, SQUARE.x1, SQUARE.z0, SQUARE.z1, '#2f6b52', 3); rect(MAWQAF.x0, MAWQAF.x1, MAWQAF.z0, MAWQAF.z1, '#6a5a3c', 2);
  const zone = { downtown: '#24465c', nile: '#22504f', old: '#54452f', brick: '#573a34' };
  for (const l of LOTS) { if (l.style === 'gate') continue; const d = .6, m = /mosque|palace/.test(l.style); rect(l.x0 + d, l.x1 - d, l.z0 + d, l.z1 - d, m ? '#3b8c86' : zone[l.zone] || '#24465c', .8); }
  if (NC) { const b = (o, c, r = 1) => rect(o.x0, o.x1, o.z0, o.z1, c, r); b(NC.compound, '#2f6b52', 4); for (const o of [NC.mall, ...NC.offices, NC.cafes, NC.south]) b(o, '#3a4668'); b(NC.plaza, '#46626f'); b(NC.fuel, '#7a4632', 2);
    g.fillStyle = '#ffffff24'; for (const x of [214, 232, 250, 268, 286]) for (const z of [-50.5, -145.5]) g.fillRect(BX(x + 5), BY(z + 5), 10 * S, 10 * S); g.fillStyle = '#1b6f96'; g.beginPath(); g.ellipse(BX(247), BY(-98), 20 * S, 11 * S, 0, 0, 7); g.fill(); }
  for (const r of ROADS) if (!r.elev) r.axis === 'z' ? rect(r.c - r.road, r.c + r.road, r.a, r.b, '#86a5b5') : rect(r.a, r.b, r.c - r.road, r.c + r.road, '#86a5b5');
  g.strokeStyle = '#ffffff70'; g.lineWidth = 1.2; g.setLineDash([8, 9]); for (const r of ROADS) if (!r.elev) { g.beginPath(); if (r.axis === 'z') { g.moveTo(BX(r.c), BY(r.a)); g.lineTo(BX(r.c), BY(r.b)); } else { g.moveTo(BX(r.a), BY(r.c)); g.lineTo(BX(r.b), BY(r.c)); } g.stroke(); } g.setLineDash([]);
  rect(86, 106, 61.3, 73.5, '#4f8f4a', .6); g.strokeStyle = '#ffffffb0'; g.lineWidth = 1.5; g.strokeRect(BX(105.2), BY(72.7), 18.4 * S, 10.6 * S);
  if (HILL) { rect(HILL.x0, HILL.x1, 36, 50, '#3a3f3ccc'); }
  for (const r of ROADS) if (r.elev) { rect(r.a, r.b, r.c - r.walk, r.c + r.walk, '#071520'); rect(r.a, r.b, r.c - r.road, r.c + r.road, '#c9a765'); }
  // names of the quarters, large and quiet
  g.textAlign = 'center'; g.textBaseline = 'middle'; const name = (ar, en, x, z, turn = 0) => { g.save(); g.translate(BX(x), BY(z)); g.rotate(turn); g.lineJoin = 'round'; g.strokeStyle = '#07121bcc'; g.lineWidth = 7; g.fillStyle = '#ffffffd0'; g.font = '700 34px "Geeza Pro","Noto Naskh Arabic",serif'; g.strokeText(ar, 0, -14); g.fillText(ar, 0, -14); g.font = '600 19px system-ui,sans-serif'; g.fillStyle = '#ffffffa8'; g.lineWidth = 5; g.strokeText(en, 0, 18); g.fillText(en, 0, 18); g.restore(); };
  name('وسط البلد', 'Downtown', 36, 2); name('جاردن سيتي', 'Garden City', -97, -52); name('القاهرة القديمة', 'Old Cairo', 126, -62); name('الحي الشعبي', 'Red-brick quarter', 0, 202); name('النيل', 'The Nile', -222, 118); name('الدقي', 'Dokki', -357, -72); name('القاهرة الجديدة', 'New Cairo', 234, -130); name('المقطم', 'Mokattam', 240, 88); name('كوبري أكتوبر', 'October flyover', -222, -186);
  return c;
}

export async function make(ctx) {
  const { st, view, keys, TEST } = ctx; if (TEST) return {};
  const Q = () => ctx.mods.find(m => m.Q)?.Q, small = document.getElementById('qmap');
  document.head.append(Object.assign(document.createElement('style'), { textContent: `
#kh{position:fixed;inset:0;z-index:40;display:flex;background:#07121bf2;opacity:0;transition:opacity .16s}#kh[hidden]{display:none}#kh.on{opacity:1}
#kh aside{width:292px;flex:none;overflow-y:auto;padding:20px 12px 20px 20px;overscroll-behavior:contain}#kh h1{margin:0 0 2px;font-size:24px;line-height:1.2}#kh h1 span{font-family:"Geeza Pro","Noto Naskh Arabic",serif;color:var(--mint)}#kh aside>p{margin:0 0 12px;opacity:.7;font-size:13px}
#kh h2{margin:16px 0 5px;font-size:13px;font-weight:650;display:flex;gap:8px;align-items:center}#kh h2 i{width:9px;height:9px;border-radius:50%}
#kh aside button{width:100%;padding:6px 8px;background:none;border-color:transparent;text-align:left;gap:10px}#kh aside button:hover,#kh aside button.sel{background:#12303f;border-color:#ffffff22}#kh aside svg{width:20px;height:20px;flex:none}#kh aside b{display:block;font-weight:600;line-height:1.25}#kh aside small{opacity:.72;font-size:12px}#kh aside em{margin-left:auto;font-style:normal;font-size:12px;opacity:.7;font-variant-numeric:tabular-nums;white-space:nowrap}
#khm{position:relative;flex:1;overflow:hidden;cursor:grab;touch-action:none}#khm:active{cursor:grabbing}#khm canvas{position:absolute;inset:0;width:100%;height:100%;cursor:inherit}
#khm .pin{position:absolute;left:0;top:0;width:32px;height:32px;margin:-16px 0 0 -16px;padding:0;border-radius:50%;justify-content:center;border:2px solid #07121b;color:#07121b;box-shadow:0 2px 8px #0008;will-change:transform}#khm .pin svg{width:19px;height:19px;pointer-events:none}#khm .pin.lo{width:25px;height:25px;margin:-12.5px 0 0 -12.5px}#khm .pin.lo svg{width:15px;height:15px}#khm .pin:hover,#khm .pin.sel{z-index:5;outline:3px solid #fff;outline-offset:0}
#khm .pin span{position:absolute;top:calc(100% + 3px);left:50%;transform:translateX(-50%);white-space:nowrap;color:#fff;font:650 13px/1.15 system-ui,"Geeza Pro",sans-serif;text-shadow:0 0 4px #07121b,0 0 4px #07121b,0 1px 6px #07121b;pointer-events:none;text-align:center}#khm .pin.lo span{display:none}#khm .pin.lo:hover span,#khm .pin.sel span,#khm.near .pin span{display:block}
#khm .pin.live::after{content:"";position:absolute;inset:-7px;border-radius:50%;border:3px solid #ff5a4d;animation:khp 1.5s infinite}@keyframes khp{0%{transform:scale(.85);opacity:1}100%{transform:scale(1.35);opacity:0}}@media (prefers-reduced-motion:reduce){#khm .pin.live::after{animation:none}}
#khc{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);width:min(460px,calc(100% - 32px));background:#0c1e2af7;border:1px solid #ffffff2b;border-radius:14px;padding:14px 16px;cursor:default}#khc[hidden]{display:none}#khc b{font-size:19px;display:block}#khc b i{font-style:normal;color:var(--mint);font-family:"Geeza Pro","Noto Naskh Arabic",serif;margin-right:8px}#khc p{margin:4px 0 10px;opacity:.88}#khc div{display:flex;gap:8px;align-items:center;flex-wrap:wrap}#khc div span{opacity:.75;font-size:13px;margin-left:auto}#khc .go{background:var(--mint);color:#07121b;font-weight:700;border-color:transparent}#khc .go kbd{color:#07121b}
#khme{position:absolute;left:0;top:0;width:0;height:0;z-index:6;pointer-events:none}#khme svg{position:absolute;left:-17px;top:-20px;width:34px;height:39px;transform-origin:17px 21.500px}#khme i{position:absolute;left:-26px;top:-26px;width:52px;height:52px;border-radius:50%;border:3px solid var(--mint);animation:khp 1.500s infinite}#khc{z-index:8}#khx,#khz{z-index:7}
#khx{position:absolute;right:16px;top:16px}#khz{position:absolute;right:16px;bottom:22px;display:grid;gap:6px}#khz button{width:42px;height:42px;justify-content:center;padding:0;font-size:22px}
#kho{position:fixed;left:22px;top:max(76px,calc(env(safe-area-inset-top) + 76px));width:150px;height:150px;border-radius:50%;pointer-events:none}#kho[hidden]{display:none}#qmap{pointer-events:auto!important;cursor:pointer}@media (max-width:699px){#kho{display:none}#kh{flex-direction:column-reverse}#kh aside{width:auto;height:34%;padding:10px 14px}#khz{bottom:auto;top:70px}}` }));
  const el = (tag, id, parent, html) => { const e = document.createElement(tag); if (id) e.id = id; if (html) e.innerHTML = html; parent?.append(e); return e; };
  const box = el('div', 'kh'); box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'City map');
  const side = el('aside', '', box), pane = el('div', 'khm', box), cv = el('canvas', '', pane), pinBox = el('div', '', pane), me = el('div', 'khme', pane, '<i></i><svg viewBox="-15 -19 30 34"><path d="M0-15L10 11L0 5L-10 11Z" fill="#fff" stroke="#07121b" stroke-width="3.500" stroke-linejoin="round"/></svg>'), card = el('div', 'khc', pane), close = el('button', 'khx', pane, '<kbd>B</kbd>Close'), zoom = el('div', 'khz', pane, '<button aria-label="Zoom in">+</button><button aria-label="Zoom out">−</button><button aria-label="Show where I am" title="Where am I">◎</button>'); card.hidden = true; document.body.append(box);
  const over = el('canvas', 'kho', document.body), dpr = min(2, devicePixelRatio || 1); over.width = over.height = 150 * dpr; const og = over.getContext('2d'), g = cv.getContext('2d');
  let B = null, open = false, list = [], pins = new Map(), sel = null, goal = null, path = null, k = 1, cx = 0, cz = 0, t = 0, wayT = 0, mine = null, off = false;

  const paths = Object.fromEntries(Object.entries(ICON).map(([n, d]) => [n, new Path2D(d)]));
  const fit = () => min(pane.clientWidth / (W + 56), pane.clientHeight / (H + 40)), clampView = () => { const w = pane.clientWidth / k / 2, h = pane.clientHeight / k / 2; cx = w * 2 >= W + 56 ? (X0 + X1) / 2 : min(X1 + 28 - w, max(X0 - 28 + w, cx)); cz = h * 2 >= H + 40 ? (Z0 + Z1) / 2 : min(Z1 + 20 - h, max(Z0 - 20 + h, cz)); };
  const px = x => pane.clientWidth / 2 + (cx - x) * k, py = z => pane.clientHeight / 2 + (cz - z) * k;
  const setZoom = (n, mx = pane.clientWidth / 2, my = pane.clientHeight / 2) => { const x = cx - (mx - pane.clientWidth / 2) / k, z = cz - (my - pane.clientHeight / 2) / k; k = min(fit() * 7, max(fit(), n)); cx = x + (mx - pane.clientWidth / 2) / k; cz = z + (my - pane.clientHeight / 2) / k; clampView(); };
  const far = p => hypot(p.x - st.x, p.z - st.z), metres = d => d < 1000 ? round(d / 5) * 5 + ' m' : (d / 1000).toFixed(1) + ' km';

  function build() {
    list = places(ctx, PLAN); pins.clear(); pinBox.replaceChildren(); const order = Object.keys(CATS);
    side.innerHTML = `<h1><span lang="ar">${rtl('خريطة القاهرة')}</span></h1><p>Choose a place, then “Show me the way”.</p>`;
    for (const c of order) { const L = list.filter(p => p.cat === c); if (!L.length) continue; el('h2', '', side, `<i style="background:${CATS[c].col}"></i>${CATS[c].en}`);
      for (const p of L) { const twin = p.icon === 'cart' && L.some(q => q !== p && q.en === p.en && (far(q) < far(p) || far(q) === far(p) && q.id < p.id)), b = el('button', '', twin ? null : side, `${svg(p.icon, CATS[c].col)}<span><b></b><small lang="ar"></small></span><em></em>`); b.querySelector('b').textContent = p.en + (p.live ? ' · ' + p.now : ''); b.querySelector('small').textContent = p.ar; b.querySelector('em').textContent = metres(length(way(st.x, st.z, p.x, p.z))); b.addEventListener('click', () => { choose(p); if (px(p.x) < 60 || px(p.x) > pane.clientWidth - 60 || py(p.z) < 60 || py(p.z) > pane.clientHeight - 190) { cx = p.x; cz = p.z; clampView(); } }); 
        const n = el('button', '', pinBox, svg(p.icon) + '<span></span>'); n.className = 'pin' + (p.main ? '' : ' lo') + (p.live ? ' live' : ''); n.style.background = CATS[c].col; n.setAttribute('aria-label', p.en); n.querySelector('span').innerHTML = `${p.en}`; n.addEventListener('click', () => choose(p)); pins.set(p.id, { n, b, p }); } }
    if (goal) { const e = list.find(p => p.id === goal.id); if (e) goal = e; }
  }
  function choose(p) {
    sel = p; for (const { n, b, p: q } of pins.values()) { n.classList.toggle('sel', q === p); b.classList.toggle('sel', q === p); }
    card.hidden = !p; if (!p) return; const on = goal?.id === p.id;
    card.innerHTML = `<b><i lang="ar"></i><span></span></b><p></p><div><button class="go"><kbd>Enter</kbd>${on ? 'Stop guiding me' : 'Show me the way'}</button><span></span></div>`;
    card.querySelector('i').textContent = p.ar; card.querySelector('b span').textContent = p.en; card.querySelector('p').textContent = p.text + (p.soon ? ' ' + p.soon + '.' : '');
    card.querySelector(':scope > div > span').textContent = metres(length(way(st.x, st.z, p.x, p.z))) + ' to walk' + (p.keys ? ' · there: ' + p.keys : ''); card.querySelector('.go').addEventListener('click', act); card.querySelector('.go').focus({ preventScroll: true });
  }
  const act = () => { if (!sel) return; if (goal?.id === sel.id) { guide(null); choose(sel); } else { guide(sel); show(false); Q()?.say(rtl(sel.ar), 'Follow the yellow line on the small map', 3); } };
  function guide(p) { goal = p; path = null; wayT = 0; if (!p) drop(); }
  const drop = () => { const q = Q(); if (q && mine && q.targetPoint === mine) q.target(null); mine = null; };
  function release() { for (const n in keys) keys[n] = false; for (const m of ctx.mods) if (m !== api) m.blur?.(); }
  function show(v) {
    if (v === open) return; open = v;
    if (v) { release(); B ||= base(); box.hidden = false; was = ''; build(); k = fit(); clampView(); choose(null); if (goal) { const e = list.find(p => p.id === goal.id); if (e) choose(e); } requestAnimationFrame(() => box.classList.add('on')); close.focus({ preventScroll: true }); document.activeElement?.blur?.(); t = 0; } else { box.classList.remove('on'); setTimeout(() => { if (!open) box.hidden = true; }, 170); }
  }

  // while it is open the game gets no keys
  addEventListener('keydown', e => { if (!open || e.metaKey || e.ctrlKey) return; const c = e.code; if (c === 'Tab') return; e.stopImmediatePropagation(); const onButton = document.activeElement?.closest?.('#kh button');
    if ((c === 'Enter' || c === 'Space') && onButton && !onButton.matches('.go,.sel')) return; e.preventDefault(); if ((c === 'KeyB' || c === 'Escape' || c === 'KeyX') && !e.repeat) show(false); else if ((c === 'Enter' || c === 'Space') && !e.repeat) act(); else if (c === 'Equal' || c === 'NumpadAdd') setZoom(k * 1.25); else if (c === 'Minus' || c === 'NumpadSubtract') setZoom(k / 1.25);
    else { const s = 60 / k, d = { ArrowLeft: [s, 0], KeyA: [s, 0], ArrowRight: [-s, 0], KeyD: [-s, 0], ArrowUp: [0, s], KeyW: [0, s], ArrowDown: [0, -s], KeyS: [0, -s] }[c]; if (d) { cx += d[0]; cz += d[1]; clampView(); } } }, true);
  close.addEventListener('click', () => show(false)); small?.addEventListener('click', () => show(true)); if (small) small.title = 'Open the map (B)';
  const [zi, zo, zh] = zoom.children; zi.addEventListener('click', () => setZoom(k * 1.5)); zo.addEventListener('click', () => setZoom(k / 1.5)); zh.addEventListener('click', () => { setZoom(max(k, fit() * 2.6)); cx = st.x; cz = st.z; clampView(); });
  pane.addEventListener('wheel', e => { e.preventDefault(); setZoom(k * Math.exp(-e.deltaY * .0016), e.clientX - pane.getBoundingClientRect().left, e.clientY - pane.getBoundingClientRect().top); }, { passive: false });
  const pts = new Map(); let moved = 0; pane.addEventListener('pointerdown', e => { if (e.target.closest('button,#khc')) return; pane.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; });
  pane.addEventListener('pointermove', e => { const o = pts.get(e.pointerId); if (!o) return; const l = pane.getBoundingClientRect(); if (pts.size === 2) { const [a, b] = [...pts.values()], d0 = hypot(a[0] - b[0], a[1] - b[1]), n = [e.clientX, e.clientY], q = o === a ? b : a; setZoom(k * hypot(n[0] - q[0], n[1] - q[1]) / (d0 || 1), (n[0] + q[0]) / 2 - l.left, (n[1] + q[1]) / 2 - l.top); } else { cx += (e.clientX - o[0]) / k; cz += (e.clientY - o[1]) / k; clampView(); } moved += hypot(e.clientX - o[0], e.clientY - o[1]); o[0] = e.clientX; o[1] = e.clientY; });
  for (const n of ['pointerup', 'pointercancel']) pane.addEventListener(n, e => { if (pts.delete(e.pointerId) && n === 'pointerup' && moved < 5) choose(null); });
  ctx.button?.('bigmap', 'B', 'Map', down => { if (down) show(true); });

  const line = (c, X, Y, w) => { if (!path) return; c.lineJoin = c.lineCap = 'round'; for (const [s, lw] of [['#07121b', w + 3], ['#ffd34d', w]]) { c.strokeStyle = s; c.lineWidth = lw; c.beginPath(); path.forEach((p, i) => i ? c.lineTo(X(p.x), Y(p.z)) : c.moveTo(X(p.x), Y(p.z))); c.stroke(); } };
  let was = '';
  function big() {
    const w = pane.clientWidth, h = pane.clientHeight; let walked = 0; for (const { p } of pins.values()) if (p.src) { p.x = p.src.x; p.z = p.src.z; walked += p.x + p.z; } me.style.transform = `translate(${px(st.x).toFixed(1)}px,${py(st.z).toFixed(1)}px)`; me.lastElementChild.style.transform = `rotate(${atan2(-sin(st.yaw), cos(st.yaw)).toFixed(3)}rad)`;
    const now = [w, h, k, cx, cz, path?.length, path?.[0].x, path?.[0].z, goal?.id, list.length, pins.size, walked.toFixed(1)].join(); if (now === was) return; was = now; if (cv.width !== round(w * dpr) || cv.height !== round(h * dpr)) { cv.width = round(w * dpr); cv.height = round(h * dpr); k = max(k, fit()); clampView(); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#0f2433'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; g.drawImage(B, px(X1), py(Z1), W * k, H * k); line(g, px, py, 5);
    pane.classList.toggle('near', k > fit() * 3.2); for (const { n, p } of pins.values()) n.style.transform = `translate(${px(p.x).toFixed(1)}px,${py(p.z).toFixed(1)}px)`;
  }
  function little() {
    const hide = !small || small.hidden; if (over.hidden !== hide) over.hidden = hide; og.setTransform(dpr, 0, 0, dpr, 0, 0); og.clearRect(0, 0, 150, 150); if (hide) return; const R = 75, m = R / 105, X = x => R + (st.x - x) * m, Y = z => R + (st.z - z) * m;
    og.save(); og.beginPath(); og.arc(R, R, R - 3, 0, 7); og.clip(); if (!Q()?.now || Q().now.route) line(og, X, Y, 3); og.restore();
    for (const p of list) { const g1 = goal?.id === p.id; if (p.cat === 'race' && !g1) continue; let x = X(p.x) - R, y = Y(p.z) - R; const d = hypot(x, y); if (d > R - 11) { if (!g1 && !p.live) continue; x *= (R - 11) / d; y *= (R - 11) / d; } if (hypot(x, y) < 9 && !g1) continue; const r = g1 ? 10 : 8; og.beginPath(); og.arc(R + x, R + y, r, 0, 7); og.fillStyle = g1 ? '#ffd34d' : CATS[p.cat].col; og.fill(); og.lineWidth = 1.5; og.strokeStyle = '#07121b'; og.stroke(); og.save(); og.translate(R + x, R + y); og.scale(r / 15, r / 15); og.translate(-12, -12); og.lineWidth = 2.5; og.lineCap = og.lineJoin = 'round'; og.stroke(paths[p.icon]); og.restore(); }
  }
  const api = {
    get open() { return open; }, show, get list() { return list; }, get goal() { return goal; }, get path() { return path; }, choose: id => choose(list.find(p => p.id === id)), guide: id => guide(list.find(p => p.id === id) || null),
    step(dt, inp) { if (open && inp) { inp.ix = inp.iz = inp.il = inp.wx = inp.wz = 0; inp.run = false; } },
    draw(dt) {
      if (off) return; if (open) { if (st.mode === 'out') show(false); else big(); }
      if ((t -= dt || .016) > 0) return; t = .1; if (!open && (wayT -= .1) <= 0) { wayT = 1; list = places(ctx, PLAN); }
      if (goal) { const e = list.find(p => p.id === goal.id); if (!e) { const r = goal.ramadan; guide(null); Q()?.say(r ? 'رمضان خلص' : 'The wedding is over', 'The guide has stopped', 2.5); } else goal = e; }
      if (goal) { const d = far(goal), up = goal.high ? Math.abs(st.base + st.y - goal.high) : 0, q = Q();
        if (d < 7 && up < 5) { const p = goal; guide(null); if (!q?.now) q?.say(rtl(p.ar), 'You are here: ' + p.en, 3); }
        else { path = way(st.x, st.z, goal.x, goal.z); if (q && !q.now && (!q.targetPoint || q.targetPoint === mine)) { mine ||= { x: 0, y: 0, z: 0 }; mine.x = goal.x; mine.y = goal.high ?? 2.2; mine.z = goal.z; if (q.targetPoint !== mine) q.target(mine); } } }
      little();
    },
    key(code, down) { if (code === 'KeyB' && down && !globalThis.KH_SHIFT?.route?.travel) { show(!open); return true; } return false; },
    blur() {}, reset() { show(false); }
  };
  globalThis.KH_MAP = api; list = places(ctx, PLAN); return api;
}
