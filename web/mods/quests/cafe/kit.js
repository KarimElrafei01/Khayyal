// Small things for quests/cafe.js: the arms (as in food.js), the card, the notes, the receipt, and the panels on screen.
import * as THREE from 'three';
import { canvas, texture, text } from '../../../parts/station/coffee-kit.js';

const { sin, cos, max, min } = Math;

// written over the posed skeleton just before drawing: the wrist is aimed so that the grip lands on a wanted point
export function makeArms(ctx) {
  const { st, actor, hero, rig } = ctx, W = new THREE.Vector3(), G = new THREE.Vector3(), D = new THREE.Vector3(), aim = new THREE.Vector3(), off = new THREE.Vector3(0, .02, .09);
  let haveOff = false;
  const toLocal = (w, out) => { const dx = w.x - st.x, dz = w.z - st.z, s = sin(st.yaw), c = cos(st.yaw); return out.set(dx * c - dz * s, w.y - (st.base + st.y + st.off), dx * s + dz * c); };
  const grip = (side, out) => { const B = hero.bone; B['wrist.' + side].getWorldPosition(out); B['finger3-1.' + side].getWorldPosition(W); out.lerp(W, .8); const k = side === 'R' ? 1 : -1; out.x += cos(st.yaw) * .028 * k; out.z -= sin(st.yaw) * .028 * k; return out; };
  // R, L = { w, p (grip point in his own frame: +x his left, +z forward), ey, c }
  const R = { w: 0, p: new THREE.Vector3(), ey: -1.3, c: .6 }, L = { w: 0, p: new THREE.Vector3(), ey: -.5, c: .45 }, o = { np: 0, sp: 0, mouth: 0 };
  // the bones of the left arm, to leave it as another feature posed it (the shopping bag)
  const left = Object.keys(hero.bone).filter(n => n.endsWith('.L') && /^(clavicle|shoulder|upperarm|lowerarm|wrist|finger|metacarpal)/.test(n)), kept = left.map(() => new THREE.Quaternion());
  function pose(keepLeft) {
    if (R.w < .01 && L.w < .01 && Math.abs(o.np) < .005 && o.sp < .005) { haveOff = false; return; }
    if (keepLeft) left.forEach((n, i) => kept[i].copy(hero.bone[n].quaternion));
    const p = { ...st.cur }; p.h -= max(-.02, min(.3, st.dip)); p.np += o.np; p.sp += o.sp;
    if (R.w > .01) { p.Rik = R.w; p.Rtx = -(R.p.x - off.x); p.Rty = R.p.y - off.y; p.Rtz = R.p.z - off.z; p.Rey = R.ey; p.Rc += (R.c - p.Rc) * R.w; aim.set(-p.Rtx, p.Rty, p.Rtz); }
    if (L.w > .01) { p.Lik = L.w; p.Ltx = L.p.x; p.Lty = L.p.y; p.Ltz = L.p.z; p.Ley = L.ey; p.Lc += (L.c - p.Lc) * L.w; }
    rig.apply(p);
    if (keepLeft) left.forEach((n, i) => hero.bone[n].quaternion.copy(kept[i]));
    actor.updateMatrixWorld(true);
    if (R.w > .99) { grip('R', G); toLocal(G, D).sub(aim); if (D.lengthSq() < .09) { off.lerp(D, haveOff ? .5 : 1); haveOff = true; } }
  }
  return { R, L, o, pose, grip, toLocal, clear() { R.w = L.w = o.np = o.sp = 0; haveOff = false; } };
}

const mat = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: .55, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .1, ...o });

export function makeCard() {
  const c = canvas(172, 272), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 172, 272); gr.addColorStop(0, '#12787a'); gr.addColorStop(1, '#062a33'); g.fillStyle = gr; g.fillRect(0, 0, 172, 272);
  g.fillStyle = '#d9b15a'; g.fillRect(30, 60, 44, 34); text(g, 'BARDI', 86, 150, 34, '#f6ead0', { w: 800 }); text(g, 'بنك البردي', 86, 190, 26, '#e8bd5c'); text(g, '•••• 4182', 86, 236, 22, '#fff');
  const m = new THREE.Mesh(new THREE.BoxGeometry(.054, .0016, .086), mat(texture(c), { roughness: .25, metalness: .2 })); m.visible = false; return m;
}

// Egyptian pounds with no real design: a drawn band, the figure in both numerals
const AR_NUM = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
export function makeNotes() {
  const c = canvas(312, 144), g = c.getContext('2d'), t = texture(c), side = new THREE.MeshStandardMaterial({ color: 0xcfd3b8, roughness: .9 }), face = mat(t, { roughness: .85 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(.15, .0042, .07), [side, side, face, side, side, side]); m.visible = false;
  let shown = 0;
  m.setAmount = n => { if (n === shown) return; shown = n; const col = { 50: '#8a5a3a', 100: '#4f5f86', 200: '#4f7a4a', 500: '#7a4a6a' }[n] || '#4f7a4a';
    g.fillStyle = '#d7dcc0'; g.fillRect(0, 0, 312, 144); g.strokeStyle = col; g.lineWidth = 6; g.strokeRect(8, 8, 296, 128); g.lineWidth = 1.5;
    for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(100, 72, 10 + i * 1.8, 44 - i, i * .24, 0, 7); g.stroke(); }
    g.fillStyle = col; g.fillRect(196, 20, 92, 104); text(g, AR_NUM(n), 242, 60, 46, '#fff'); text(g, String(n), 242, 104, 30, '#fff'); text(g, 'جنيه', 40, 34, 26, col); text(g, 'EGP', 40, 114, 22, col);
    t.needsUpdate = true; };
  return m;
}

export function makeReceipt() {
  const c = canvas(240, 384), g = c.getContext('2d'), t = texture(c);
  const geo = new THREE.PlaneGeometry(.074, .118, 1, 8); geo.translate(0, -.059, 0);
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getY(i) * p.getY(i) * 1.4); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat(t, { side: THREE.DoubleSide, roughness: .95, emissiveIntensity: .16 })); m.visible = false;
  m.write = (kind, amount, balance) => { g.fillStyle = '#f7f5ee'; g.fillRect(0, 0, 240, 384); const ink = '#2a2c30';
    text(g, 'بنك البردي', 120, 36, 30, ink); text(g, 'BARDI BANK', 120, 68, 20, ink); g.fillStyle = ink; g.fillRect(20, 90, 200, 2);
    text(g, kind === 'deposit' ? 'إيداع · DEPOSIT' : 'سحب · WITHDRAWAL', 120, 126, 21, ink); text(g, amount + ' EGP', 120, 176, 44, ink, { w: 800 }); text(g, 'الرصيد · Balance', 120, 242, 20, ink); text(g, balance + ' EGP', 120, 280, 30, ink);
    g.fillRect(20, 316, 200, 2); text(g, 'شكراً · Thank you', 120, 350, 20, ink); t.needsUpdate = true; };
  return m;
}

const CSS = `#qcafeask,#qcafe{background:#0c1e2af0;border:1px solid #7fffe666;border-radius:12px}
#qcafeask{left:66%;top:56%;padding:11px 18px;text-align:center;min-width:200px}
#qcafeask i,#qcafe i{font-style:normal;font-family:"Geeza Pro","Noto Naskh Arabic",serif}#qcafeask i{display:block;font-size:24px;line-height:1.35;color:var(--mint)}#qcafeask b{display:block;font-size:16px}#qcafeask p{margin:2px 0 8px;opacity:.85}
#q #qcafeask button,#q #qcafe button{pointer-events:auto}#qcafeask button{display:inline-flex;gap:7px;align-items:center}
#qcafe{right:22px;top:128px;width:310px;padding:12px 14px;max-height:calc(100vh - 250px);overflow:auto}
#qcafe h3{margin:0;font-size:15px;display:flex;justify-content:space-between;gap:10px}#qcafe h3 i{font-size:18px;color:var(--mint)}
#qcafe .money{margin:4px 0 8px;font-size:13px;opacity:.9;font-variant-numeric:tabular-nums}#qcafe .money b{font-size:17px;margin:0 3px}
#qcafe .list{display:grid;gap:4px}#qcafe .list.two{grid-template-columns:1fr 1fr}
#qcafe .opt{display:grid;grid-template-columns:18px 1fr auto;align-items:center;gap:6px;text-align:left;width:100%;padding:5px 8px;border-radius:8px;border:1px solid #ffffff24;background:#ffffff0d;color:inherit;font:inherit;font-size:13px;cursor:pointer}
#qcafe .opt u{text-decoration:none;opacity:.6}#qcafe .opt em{font-style:normal;font-variant-numeric:tabular-nums;color:var(--mint)}#qcafe .opt i{display:block;font-size:14px;opacity:.85}
#qcafe .opt.sel{border-color:var(--mint);background:#7fffe626}
#qcafe .row{display:flex;gap:4px;margin-top:8px}#qcafe .row button{flex:1;padding:5px;border-radius:8px;border:1px solid #ffffff24;background:#ffffff0d;color:inherit;font:inherit;font-size:13px;cursor:pointer}#qcafe .row button.sel{border-color:var(--mint);background:#7fffe626}
#qcafe .foot{display:flex;gap:8px;margin-top:10px}#qcafe .foot button{display:inline-flex;gap:7px;align-items:center}#qcafe small{display:block;margin-top:7px;opacity:.75;font-size:12px}
#qcafeeat{left:50%;bottom:128px;transform:translateX(-50%);display:flex;gap:8px;white-space:nowrap}#q #qcafeeat.on{pointer-events:auto}#qcafeeat button{pointer-events:auto;display:flex;gap:9px;align-items:center;background:#0c1e2ae0;border:1px solid #ffffff1c;border-radius:10px;padding:8px 14px}
@media (max-width:700px){#qcafeask{left:50%;top:auto;bottom:210px;transform:translateX(-50%)}#qcafe{left:8px;right:8px;width:auto;top:auto;bottom:120px;max-height:52vh}}`;

export function makeUI(box, press) {
  const css = document.createElement('style'); css.textContent = CSS; document.head.append(css);
  const el = (tag, parent, cls, t) => { const e = document.createElement(tag); if (cls) e.className = cls; if (t) e.textContent = t; parent.append(e); return e; };
  const tap = (e, f) => e.addEventListener('pointerdown', ev => { ev.stopPropagation(); ev.preventDefault(); f(); });
  const key = (parent, k, code) => { const b = el('button', parent); el('kbd', b, '', k); const l = el('span', b); tap(b, () => press(code)); return { b, l }; };
  const show = (e, on) => { if (e.classList.contains('on') === on) return; e.classList.toggle('on', on); e.style.visibility = on ? 'visible' : 'hidden'; };
  const ask = el('div', box), askA = el('i', ask), askE = el('b', ask), askP = el('p', ask), askB = key(ask, 'G', 'KeyG'); ask.id = 'qcafeask'; askA.lang = 'ar'; askA.dir = 'rtl';
  const panel = el('div', box), head = el('h3', panel), hE = el('span', head), hA = el('i', head), money = el('div', panel, 'money'), list = el('div', panel, 'list'), row = el('div', panel, 'row'), foot = el('div', panel, 'foot'), note = el('small', panel); panel.id = 'qcafe'; hA.lang = 'ar'; hA.dir = 'rtl';
  const ok = key(foot, 'G', 'KeyG'), no = key(foot, 'X', 'KeyX');
  const eat = el('div', box); eat.id = 'qcafeeat'; const eA = key(eat, 'G', 'KeyG'), eB = key(eat, 'W', 'KeyW');
  for (const e of [ask, panel, eat]) e.style.visibility = 'hidden';
  let shown = '';
  const txt = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  return {
    ask(a) { show(ask, !!a); askB.b.tabIndex = a ? 0 : -1; if (!a) return; txt(askA, a.ar); txt(askE, a.en); txt(askP, a.text); txt(askB.l, a.verb); },
    // m = { en, ar, cash, bank, options: [{ en, ar, price }], sel, two, sugar: [..] | null, sugarSel, ok, close, note, pick(i), sweet(i) } | null
    panel(m) {
      show(panel, !!m); if (!m) { shown = ''; return; }
      const sig = [m.en, m.cash, m.bank, m.sel, m.sugarSel, m.note, m.ok, m.close, ...m.options.map(o => o.en + o.price)].join('|'); if (sig === shown) return; shown = sig;
      txt(hE, m.en); txt(hA, m.ar);
      money.replaceChildren('Cash', el('b', money, '', String(m.cash)), 'EGP' + (m.bank === undefined ? '' : '  ·  Bank'), ...(m.bank === undefined ? [] : [el('b', money, '', String(m.bank)), 'EGP']));
      list.className = 'list' + (m.two ? ' two' : ''); list.replaceChildren();
      m.options.forEach((o, i) => { const b = el('button', list, 'opt' + (i === m.sel ? ' sel' : '')); el('u', b, '', String(i + 1)); const s = el('span', b); el('span', s, '', o.en); const a = el('i', s, '', o.ar); a.lang = 'ar'; a.dir = 'rtl'; el('em', b, '', o.price === undefined ? '' : o.price + ''); tap(b, () => m.pick(i)); });
      row.style.display = m.sugar ? '' : 'none'; row.replaceChildren(); m.sugar?.forEach((s, i) => { const b = el('button', row, i === m.sugarSel ? 'sel' : '', s); tap(b, () => m.sweet(i)); });
      ok.b.style.display = m.ok ? '' : 'none'; txt(ok.l, m.ok || ''); txt(no.l, m.close); txt(note, m.note || '');
    },
    // the buttons while he carries a cup: { g: 'Sip (3 left)' | null, w: 'Get up' | null }
    eat(a) { show(eat, !!a); if (!a) return; eA.b.style.display = a.g ? '' : 'none'; txt(eA.l, a.g || ''); eB.b.style.display = a.w ? '' : 'none'; txt(eB.l, a.w || ''); }
  };
}
