// Buying from the corniche carts and eating what you bought: walk up, G, the hand-over, then G for each bite or sip.
// Money is Egyptian pounds in Q.mem.money (starts at 100). Carts come from city.parts.street.food (web/town/food.js);
// the street owns their colliders and their vendors.
import * as THREE from 'three';
import { P } from '../../anim.js';
import { ITEMS } from '../../town/food.js';

export const MENU = {
  hommos: { ar: 'حمص الشام', en: 'Hommos el sham', price: 15, give: 'اتفضل يا باشا', verb: 'Sip' },
  corn: { ar: 'درة مشوي', en: 'Grilled corn', price: 20, give: 'اتفضل، سخنة أهي', verb: 'Bite' },
  potato: { ar: 'بطاطا حلوة', en: 'Roasted sweet potato', price: 15, give: 'خد بالك، سخنة', verb: 'Bite' }
};
const BITES = 5, START = 100, HEAL = 14, REACH = 1.7;
const LINES = [['تسلم إيدك!', 'Bless your hands'], ['يا سلام!', 'Now that is good'], ['بالهنا والشفا', 'Enjoy it']];
const rtl = t => '\u200f' + t + '\u200f';
const { sin, cos, PI, min, max, hypot } = Math, cl = (x, a = 0, b = 1) => min(b, max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };

export async function make(ctx, Q) {
  const { S, cam, st, city, actor, hero, rig, keys, custom, TEST } = ctx;
  if (!city) return null;
  const food = city.parts.street?.food;
  if (!food) return null;
  const carts = food.carts;

  // ---- small pieces on screen: the offer, and the purse
  const css = document.createElement('style'); css.textContent = `#qfood{left:66%;top:46%;background:#0c1e2af0;border:1px solid #7fffe666;border-radius:12px;padding:11px 18px;text-align:center;min-width:200px}
#qfood i{display:block;font-style:normal;font-size:27px;line-height:1.35;color:var(--mint);font-family:"Geeza Pro","Noto Naskh Arabic",serif}#qfood b{display:block;font-size:17px}#qfood p{margin:2px 0 8px;opacity:.85}#qfood button{display:inline-flex;pointer-events:auto}
#qpurse{right:22px;top:76px;background:#0c1e2ae0;border:1px solid #ffffff1c;border-radius:10px;padding:7px 13px;font-size:14px;font-variant-numeric:tabular-nums}#qpurse b{font-size:20px;margin-right:6px}#qpurse em{font-style:normal;color:var(--mint);margin-left:9px;font-weight:700}
@media (max-width:700px){#qfood{left:50%;top:auto;bottom:210px;transform:translateX(-50%)}}`; document.head.append(css);
  const el = (tag, parent, id) => { const e = document.createElement(tag); if (id) e.id = id; parent.append(e); return e; };
  const ask = el('div', Q.box, 'qfood'), aAr = el('i', ask), aEn = el('b', ask), aP = el('p', ask), aB = el('button', ask), aK = el('kbd', aB), aL = el('span', aB); aAr.lang = 'ar'; aAr.dir = 'rtl'; aK.textContent = 'G';
  const eatB = el('button', Q.box, 'qeat'), eK = el('kbd', eatB), eL = el('span', eatB); eK.textContent = 'G'; eatB.style.cssText = 'left:50%;bottom:128px;transform:translateX(-50%);background:#0c1e2ae0;border:1px solid #ffffff1c;border-radius:10px;padding:8px 14px;display:flex;gap:9px;align-items:center';
  eatB.addEventListener('pointerdown', e => { e.stopPropagation(); key('KeyG', true); });
  const purse = el('div', Q.box, 'qpurse'), pN = el('b', purse), pU = el('span', purse), pD = el('em', purse); pU.textContent = 'EGP'; purse.setAttribute('role', 'status');
  const txt = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  let purseT = 0, delta = '';
  const money = () => { const m = Q.mem.money; return Number.isFinite(m) ? m : START; };
  const pay = d => { Q.mem.money = money() + d; Q.save(); purseT = 4.5; delta = (d > 0 ? '+' : '−') + Math.abs(d); };
  ctx.on('quest', e => { if (e.why === 'won' && !String(e.id).startsWith('view-')) pay(50); });
  ctx.on('kite', () => pay(10));

  // ---- things in the hand
  const made = {}, thing = name => { let g = made[name]; if (!g) { g = made[name] = food.item(name); g.visible = false; S.add(g); } return g; };
  const hideAll = () => { for (const n in made) made[n].visible = false; food.emit(null); };
  const nameOf = (kind, bites) => kind === 'hommos' ? 'hommos-cup' : ITEMS[kind][bites < 1 ? 0 : bites < 3 ? 1 : bites < 4 ? 2 : 3];
  // a pound note: no real design
  const note = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#b9c4a0'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#5d7052'; g.lineWidth = 3; g.strokeRect(6, 6, 116, 52); g.beginPath(); g.arc(34, 32, 15, 0, 7); g.stroke(); g.fillStyle = '#44563d'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.fillText('٢٠', 90, 41);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(.14, .07), new THREE.MeshStandardMaterial({ map: t, roughness: .9, side: THREE.DoubleSide })); m.visible = false; S.add(m); return m; })();

  // ---- state
  let near = null, hold = null, buy = null, bite = null, toss = null, chew = 0, wArm = 0, calm = 0, camK = 0, clock = 0;
  const camPos = new THREE.Vector3(), camAt = new THREE.Vector3(), look = new THREE.Vector3(), V = new THREE.Vector3(), W = new THREE.Vector3(), G = new THREE.Vector3(), H = new THREE.Vector3(), D = new THREE.Vector3(), Qy = new THREE.Quaternion(), Qt = new THREE.Quaternion(), EU = new THREE.Euler(0, 0, 0, 'YXZ'), UP = new THREE.Vector3(0, 1, 0);
  const offR = new THREE.Vector3(-.0, .02, .09), aimR = new THREE.Vector3(); let haveOff = false;
  const fwd = () => V.set(sin(st.yaw), 0, cos(st.yaw));

  custom.foodbuy = { free: true, step() { st.vx = st.vz = st.vy = 0; st.an = st.roll = 0; return P.stand; } };

  function start(c) {
    const m = MENU[c.kind]; near = null;
    const yaw = Math.atan2(c.serve.x - c.customer.x, c.serve.z - c.customer.z);
    buy = { cart: c, t: 0, x: st.x, z: st.z, yaw0: st.yaw, yaw, paid: false, given: false, free: money() < m.price || !!globalThis.KH_REP?.treat(), said: false };
    st.vx = st.vz = 0; ctx.go('foodbuy', .2); purseT = 6; delta = '';
    // over his right shoulder, or the left if something is in the way
    const f = new THREE.Vector3(sin(yaw), 0, cos(yaw)), r = new THREE.Vector3(-cos(yaw), 0, sin(yaw)), h = c.customer;
    let best = -1;
    for (const side of [1, -1]) { const p = new THREE.Vector3().copy(h).addScaledVector(f, -.62).addScaledVector(r, side * 1.95); p.y = h.y + 1.72; const free = city.ray(h.x, h.y + 1.5, h.z, p.x, p.y, p.z); if (free > best + .05) { best = free; camPos.lerpVectors(new THREE.Vector3(h.x, h.y + 1.5, h.z), p, max(.45, free - .04)); camAt.copy(h).addScaledVector(f, .72).addScaledVector(r, side * .12); camAt.y = h.y + 1.22; } }
    city.parts.people?.act?.(c.vendor.x, c.vendor.z, 'give', 3.4);
  }
  function give() {
    const b = buy, c = b.cart, m = MENU[c.kind];
    if (!b.paid) { b.paid = true; if (b.free) Q.say(rtl('خليها علينا المرة دي'), 'This one is on the house', 2.6); else pay(-m.price); }
    if (!b.given) { b.given = true; hideAll(); hold = { kind: c.kind, bites: 0 }; wArm = 1; calm = 9; }
  }
  function finish() {
    if (!buy) return; give(); buy = null; note.visible = false;
    if (st.mode === 'foodbuy') ctx.go('ground', .25);
  }
  function takeBite() {
    if (!hold || bite || toss || st.mode !== 'ground' || calm < .5 || hypot(st.vx, st.vz) > 3.4) return false;
    bite = { t: 0, done: false }; return true;
  }
  function eat() {
    hold.bites++; const C = ctx.mods.find(m => m.C)?.C; if (C) C.health = min(100, C.health + HEAL);
    chew = 1.4;
    if (hold.bites === 1 || hold.bites === BITES) { const l = LINES[hold.bites === 1 ? (clock * 7 | 0) % 2 + 1 : 0]; Q.say(rtl(l[0]), l[1], 1.8); }
  }
  function drop() { hold = null; bite = null; toss = null; wArm = 0; hideAll(); }

  // ---- the arms: written over the posed skeleton just before drawing
  const toLocal = (w, out) => { const dx = w.x - st.x, dz = w.z - st.z, s = sin(st.yaw), c = cos(st.yaw); return out.set(dx * c - dz * s, w.y - (st.base + st.y + st.off), dx * s + dz * c); };
  const toWorld = (x, y, z, out) => { const s = sin(st.yaw), c = cos(st.yaw); return out.set(st.x + x * c + z * s, st.base + st.y + st.off + y, st.z - x * s + z * c); };
  const gripPoint = (side, out) => { const B = hero.bone; B['wrist.' + side].getWorldPosition(out); B['finger3-1.' + side].getWorldPosition(W); out.lerp(W, .8); const k = side === 'R' ? 1 : -1; out.x += cos(st.yaw) * .028 * k; out.z -= sin(st.yaw) * .028 * k; return out; };
  // R/L = { w, x, y, z (grip point in his own frame), ey, c }
  const R = { w: 0, p: new THREE.Vector3(), ey: -.5, c: .7 }, L = { w: 0, p: new THREE.Vector3(), ey: -.5, c: .45 };
  let np = 0, sp = 0;
  function pose() {
    if (R.w < .01 && L.w < .01 && Math.abs(np) < .005) { haveOff = false; return false; }
    const p = { ...st.cur }; p.h -= cl(st.dip, -.02, .30); p.np += np; p.sp += sp;
    if (R.w > .01) { // aim the wrist so that the grip lands on the wanted point (the offset is measured from the last frame)
      p.Rik = R.w; p.Rtx = -(R.p.x - offR.x); p.Rty = R.p.y - offR.y; p.Rtz = R.p.z - offR.z; p.Rey = R.ey; p.Rc += (R.c - p.Rc) * R.w; aimR.set(-p.Rtx, p.Rty, p.Rtz); }
    if (L.w > .01) { p.Lik = L.w; p.Ltx = L.p.x - .02; p.Lty = L.p.y - .02; p.Ltz = L.p.z - .09; p.Ley = L.ey; p.Lc += (L.c - p.Lc) * L.w; }
    rig.apply(p); actor.updateMatrixWorld(true);
    if (R.w > .99) { gripPoint('R', G); toLocal(G, D).sub(aimR); if (D.lengthSq() < .09) { offR.lerp(D, haveOff ? .5 : 1); haveOff = true; } }
    return true;
  }

  function place(name, pos, yaw, rx = 0, rz = 0, spin = 0) { // spin turns it about its own axis, after the tilt
    const g = thing(name); g.visible = true; g.position.copy(pos); EU.set(rx, yaw, rz); g.quaternion.setFromEuler(EU); if (spin) g.rotateY(spin); return g;
  }
  const level = (g, frac) => { const l = g.getObjectByName('liquid'); if (l) { l.scale.y = max(.05, frac); l.visible = frac > .02; } const q = g.getObjectByName('peas'); if (q) q.visible = frac > .25; };
  // the glass has its handle on +x: turn it so that the handle is on the side of the hand that holds it
  const turn = kind => kind === 'hommos' ? PI : 0;
  // where the steam comes off each thing, from its grip point
  const steamAt = (kind, g, out) => out.set(kind === 'hommos' ? -.065 : 0, kind === 'hommos' ? .06 : kind === 'corn' ? .14 : .13, 0).applyQuaternion(g.quaternion).add(g.position);

  // held item: where it sits, and how it comes to the mouth
  const HOLD = { hommos: [-.23, 1.22, .31], corn: [-.23, 1.22, .36], potato: [-.16, 1.18, .32] };
  // grip point at the mouth, measured from the head bone, and how the thing tips towards him
  const MOUTH = { hommos: { d: [-.07, -.106, .17], rx: -.6, rz: 0 }, corn: { d: [-.125, -.08, .15], rx: 0, rz: -1.45 }, potato: { d: [-.03, -.14, .19], rx: -.6, rz: 0 } };

  function update(dt) {
    dt = min(dt || 0, .05); if (!TEST) purseT -= dt;
    R.w = L.w = 0; np = sp = 0; food.emit(null); note.visible = false;
    if (buy) {
      const b = buy, c = b.cart, t = b.t, m = MENU[c.kind];
      // vendor side of the counter
      const vx = c.vendor.x + sin(c.yaw) * .36, vz = c.vendor.z + cos(c.yaw) * .36;
      const name = nameOf(c.kind, 0);
      if (t > .9 && !b.given) {
        const up = ss(.9, 2.0, t), over = ss(2.2, 2.85, t);
        W.set(vx + (c.serve.x - vx) * over, c.serve.y + .06 + .12 * up * (1 - over) + .2 * sin(PI * over), vz + (c.serve.z - vz) * over);
        const rest = c.kind === 'potato' ? .03 : c.kind === 'corn' ? .03 : 0; W.y += rest * over;
        const g = place(name, W, b.yaw, 0, c.kind === 'corn' ? -.25 * over : 0, turn(c.kind));
        level(g, ss(1.0, 2.0, t)); food.emit(steamAt(c.kind, g, H), .5 + .5 * up, t < 2.2 ? 0 : 2);
      } else if (t <= .9) food.emit(W.set(vx, c.serve.y + .02, vz), ss(.2, .9, t) * .55, 0);
      if (t > 2.3) {
        // he reaches for it, then draws it in
        toLocal(c.serve, D); D.y += .02 + (c.kind === 'corn' ? -.01 : 0); D.x = cl(D.x, -.3, .1); D.z = cl(D.z, .2, .56);
        const h = HOLD[c.kind], back = ss(3.05, 3.7, t);
        R.w = ss(2.3, 2.85, t); R.p.set(D.x + (h[0] - D.x) * back, D.y + (h[1] - D.y) * back, D.z + (h[2] - D.z) * back); R.ey = -1.3; R.c = .35 + .4 * ss(2.85, 3.05, t); sp = .12 * R.w * (1 - back);
      }
      if (!b.free && t > 2.9 && t < 3.9) { const k = ss(2.95, 3.45, t); L.w = ss(2.9, 3.2, t) * (1 - ss(3.6, 3.9, t)); toLocal(c.serve, D); D.x = cl(D.x + .12, .05, .28); D.z = cl(D.z, .2, .5); L.p.set(.2 + (D.x - .2) * k, 1.12 + (D.y + .06 - 1.12) * k, .2 + (D.z - .2) * k); L.c = .55; }
      if (!b.said && t > 2.15) { b.said = true; Q.say(rtl(m.give), '«' + m.ar + '»', 1.8); }
      if (t > 3.02 && !b.given) give();
    }
    // holding, biting, throwing the rest away
    if (hold) {
      const away = !buy && !(st.mode === 'ground' && !st.riding && hypot(st.vx, st.vz) < 3.6 && !(st.combat > 0));
      if (st.mode === 'out') return drop();
      if (away) { calm = 0; if (bite) bite = null; if (toss) return drop(); wArm = max(0, wArm - dt * 8); }
      else { calm += dt; if (calm > .7 || buy) wArm = min(1, wArm + dt * 3.5); }
    }
    if (hold && !buy && wArm > 0) {
      const kind = hold.kind, name = nameOf(kind, hold.bites), h = HOLD[kind];
      let k = 0, tilt = 0;
      if (bite) {
        bite.t += dt; const t = bite.t; k = ss(0, .55, t) * (1 - ss(1.15, 1.65, t)); tilt = ss(.3, .65, t) * (1 - ss(1.1, 1.5, t));
        if (!bite.done && t > .85) { bite.done = true; eat(); }
        if (t > 1.65) { bite = null; if (hold.bites >= BITES) toss = { t: 0, free: false, v: new THREE.Vector3(), p: new THREE.Vector3() }; }
      }
      if (chew > 0) { chew -= dt; if (!bite || bite.t > 1) np += .035 * sin(clock * 17) * min(1, chew); }
      const walk = cl(hypot(st.vx, st.vz) / 2), bob = .012 * sin(st.ph * PI * 4) * walk;
      R.w = wArm; R.ey = -1.3; R.c = .75; R.p.set(h[0], h[1] + bob, h[2]);
      if (k > 0) {
        hero.bone.head.getWorldPosition(H); toLocal(H, D); const mo = MOUTH[kind];
        D.x += mo.d[0]; D.y += mo.d[1]; D.z += mo.d[2];
        R.p.lerp(D, k); R.ey = -1.3 - 1.9 * k; np += (kind === 'hommos' ? -.16 : .16) * tilt;
      }
      if (toss) {
        toss.t += dt; const t = toss.t, sw = ss(0, .4, t);
        R.p.set(h[0] - .22 * sw, h[1] - .28 * sw, h[2] - .05 * sw); R.w = wArm * (1 - ss(.55, .95, t)); R.c = .75 - .6 * ss(.3, .45, t);
        if (t > 1.6) { drop(); R.w = 0; }
      }
    }
  }

  // placing things after the skeleton is posed
  function placeHeld() {
    if (!hold || buy) return;
    const kind = hold.kind, name = nameOf(kind, hold.bites);
    for (const n in made) if (n !== name) made[n].visible = false;
    if (toss && toss.free) {
      const dt = toss.dt, floor = city.floor(toss.p.x, toss.p.z, toss.p.y) + .03;
      if (toss.p.y > floor) { toss.v.y -= 9 * dt; toss.p.addScaledVector(toss.v, dt); toss.p.y = max(floor, toss.p.y); toss.spin += dt * 7; }
      const g = place(name, toss.p, st.yaw, toss.spin, toss.spin * .6); level(g, 0); g.visible = toss.t < 1.5; return;
    }
    if (wArm <= .15 || !actor.visible) { if (made[name]) made[name].visible = false; return; }
    gripPoint('R', G);
    let rx = 0, rz = 0;
    if (bite) { const t = bite.t, tilt = ss(.3, .65, t) * (1 - ss(1.1, 1.5, t)); rx = MOUTH[kind].rx * tilt; rz = MOUTH[kind].rz * tilt; }
    else if (kind === 'corn') rz = -.2;
    const g = place(name, G, st.yaw, rx, rz, kind === 'corn' ? hold.bites * 1.25 + PI : turn(kind));
    level(g, 1 - hold.bites / BITES);
    if (toss && toss.t > .34) { toss.free = true; toss.p.copy(G); toss.v.set(-cos(st.yaw) * 1.1 + sin(st.yaw) * .5, 1.1, sin(st.yaw) * 1.1 + cos(st.yaw) * .5); toss.spin = 0; }
    else if (hold.bites < BITES) food.emit(steamAt(kind, g, H), (1 - hold.bites / (BITES + 1)) * (bite ? .5 : 1));
  }

  function hud() {
    if (TEST) return;
    const show = !!near;
    ask.classList.toggle('on', show); ask.style.visibility = show ? 'visible' : 'hidden'; aB.tabIndex = show ? 0 : -1;
    if (show) { const m = MENU[near.kind]; txt(aAr, m.ar); txt(aEn, m.en); txt(aP, m.price + ' pounds'); txt(aL, 'Buy'); }
    const canEat = hold && !buy && !toss && !bite && calm > .7 && !Q.now;
    eatB.classList.toggle('on', !!canEat); eatB.style.visibility = canEat ? 'visible' : 'hidden'; eatB.style.pointerEvents = canEat ? 'auto' : 'none'; eatB.tabIndex = canEat ? 0 : -1; if (canEat) txt(eL, MENU[hold.kind].verb + ' (' + (BITES - hold.bites) + ' left)');
    const shop = !!buy || carts.some(c => hypot(st.x - c.x, st.z - c.z) < 7);
    purse.classList.toggle('on', shop || purseT > 0); txt(pN, String(money())); txt(pD, purseT > 0 ? delta : '');
  }
  aB.addEventListener('pointerdown', e => { e.stopPropagation(); key('KeyG', true); });

  const otherPrompt = () => !Q.now && !st.riding && Q.places.some(p => p.on && hypot(st.x - p.x, st.z - p.z) + Math.abs(st.base + st.y - p.y) * .7 < 2.6);
  function key(code, down) {
    if (!down || code !== 'KeyG') return false;
    if (buy) return true;
    if (near && !hold) { start(near); return true; }
    if (hold && !otherPrompt()) return takeBite() || !!bite;
    return false;
  }

  const api = {
    key,
    step(dt, inp) {
      clock += dt;
      if (buy) {
        const b = buy, c = b.cart; b.t += dt;
        if (st.mode !== 'foodbuy') return finish(); // knocked away or he chose to do something else: it is still his
        const k = ss(0, .35, b.t), e = b.yaw - b.yaw0; st.x = b.x + (c.customer.x - b.x) * k; st.z = b.z + (c.customer.z - b.z) * k; st.yaw = b.yaw0 + Math.atan2(sin(e), cos(e)) * k;
        if (b.t > 4.0 || b.t > .3 && (keys.w || keys.a || keys.s || keys.d || inp?.il > .2)) finish();
        return;
      }
      near = null;
      if (!hold && !Q.now && st.mode === 'ground' && !st.riding && hypot(st.vx, st.vz) < 3) { let d = REACH; for (const c of carts) { const e = hypot(st.x - c.customer.x, st.z - c.customer.z); if (e < d && !otherPrompt()) { d = e; near = c; } } }
    },
    draw(dt, snap) {
      update(dt || 0); if ((buy || hold) && !pose()) actor.updateMatrixWorld(true); if (toss) toss.dt = min(dt || 0, .05); placeHeld();
      // the camera leaves the follow view for the exchange and comes back
      const want = buy ? 1 : 0; camK += (want - camK) * (snap ? 1 : 1 - Math.exp(-(dt || 0) * (want ? 4.5 : 5.5)));
      if (camK > .004) { actor.visible = true; cam.getWorldDirection(look).multiplyScalar(2).add(cam.position); cam.position.lerp(camPos, camK); look.lerp(camAt, camK); cam.lookAt(look); cam.updateMatrixWorld(); }
      hud();
    },
    reset() { buy = null; near = null; camK = 0; drop(); note.visible = false; purseT = 0; },
    blur() { }
  };
  // the note rides in his left hand
  const draw0 = api.draw; api.draw = (dt, snap) => { draw0(dt, snap); if (buy && L.w > .5 && buy.t < 3.5) { gripPoint('L', note.position); note.position.y += .02; note.rotation.set(-1.1, st.yaw, 0, 'YXZ'); note.visible = true; } else if (buy && !buy.free && buy.t >= 3.5 && buy.t < 3.9) { note.position.copy(buy.cart.serve); note.position.y += .012; note.rotation.set(-PI / 2, buy.cart.yaw + .3, 0, 'YXZ'); note.visible = true; } };
  api.debug = { probe() { const o = { eye: hero.info.eye }, v = new THREE.Vector3(), f = q => [+q.x.toFixed(3), +q.y.toFixed(3), +q.z.toFixed(3)]; for (const n of ['head', 'neck01', 'wrist.R', 'finger3-1.R', 'lowerarm01.R', 'upperarm01.R']) { hero.bone[n].getWorldPosition(v); o[n] = f(toLocal(v, D)); } gripPoint('R', G); o.grip = f(toLocal(G, D)); o.aim = f(aimR); o.off = f(offR); return JSON.stringify(o); }, get state() { return { buy: buy && +buy.t.toFixed(2), hold: hold && hold.kind, bites: hold?.bites, bite: bite && +bite.t.toFixed(2), toss: !!toss, near: near && near.kind, money: money(), camK: +camK.toFixed(2) }; }, carts, food, start, takeBite };
  return api;
}
