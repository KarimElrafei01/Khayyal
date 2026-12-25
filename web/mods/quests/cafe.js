// Fuel Up's cash machine and coffee: walk up, G. Loaded only with &cafe=1 (until it is switched on).
// ATM (Bardi Bank, invented): card, PIN, withdraw / deposit / balance. Cash is Q.mem.money, the account Q.mem.bank; both change in
// one save at one moment, so nothing that interrupts him can lose or double money.
// Coffee: self-service unit in the mart, or a barista at the kiosk and the cafe counters; he carries the cup, G sips, G sits.
// The units are web/town/station-atm.js and station-coffee.js, placed by the station (returned as station.atm and station.coffee).
import * as THREE from 'three';
import { makeSpot } from './spot.js';
import { P } from '../../anim.js';
import { CLIPS } from '../../town/people-clips.js';
import { makeCup, makeSteam, SIZES, material, Solid, PAT, atlas, text } from '../../parts/station/coffee-kit.js';
import { makeArms, makeCard, makeNotes, makeReceipt, makeUI } from './cafe/kit.js';

const { sin, cos, PI, min, max, hypot, atan2, abs, exp } = Math, cl = (x, a = 0, b = 1) => min(b, max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, wrap = a => atan2(sin(a), cos(a));
const rtl = t => '\u200f' + t + '\u200f';
const BANK = 2000, START = 100, SIPS = 5, HEAL = 8, AMOUNTS = [50, 100, 200, 500], PIN_KEYS = [1, 5, 8, 10];
export const DRINKS = [
  { id: 'turkish', en: 'Turkish coffee', ar: 'قهوة تركي', price: 35, size: 's', pour: 3.6, flow: 0x241006 },
  { id: 'espresso', en: 'Espresso', ar: 'اسبريسو', price: 40, size: 's', pour: 3.6, flow: 0x3a1c0a },
  { id: 'cappuccino', en: 'Cappuccino', ar: 'كابتشينو', price: 60, size: 'm', pour: 5, flow: 0x5a3216, milk: 0xd9bd94 },
  { id: 'latte', en: 'Latte', ar: 'لاتيه', price: 65, size: 'l', pour: 5.4, flow: 0x5a3216, milk: 0xe2cba6 },
  { id: 'spanish', en: 'Spanish latte', ar: 'سبانش لاتيه', price: 75, size: 'l', pour: 5.4, flow: 0x5a3216, milk: 0xdcb884 },
  { id: 'iced', en: 'Iced latte', ar: 'آيس لاتيه', price: 70, size: 'l', pour: 4.8, flow: 0x4a2a12, milk: 0xd2b28a, cold: true },
  { id: 'tea', en: 'Tea with mint', ar: 'شاي بالنعناع', price: 25, size: 'm', pour: 4, flow: 0x9a4410 }
];
const SUGAR = ['سادة · none', 'مظبوط · medium', 'زيادة · extra'];

export async function make(ctx, Q) {
  const { S, cam, st, city, actor, hero, custom, TEST } = ctx;
  const QS = new URLSearchParams(location.search);
  if (!city) return null;
  const street = city.parts.street; if (!street) return null;
  const station = street.bigParts?.find(p => p.coffee || p.atm), mart = street.mart || station?.mart;

  // ---- the places
  const places = [], standin = [];
  const toWorld = (pl, x, y, z, out) => { const s = sin(pl.yaw), c = cos(pl.yaw); return out.set(pl.x + x * c + z * s, pl.y + y, pl.z - x * s + z * c); };
  const addPlace = (type, at, o) => { const pl = { type, x: at.x, y: at.y ?? city.floor(at.x, at.z, 1), z: at.z, yaw: at.yaw, ...o }; pl.stand = toWorld(pl, pl.sx || 0, 0, pl.sz, new THREE.Vector3()); pl.face = wrap(pl.yaw + PI); places.push(pl); return pl; };
  let atmAt = station?.atm, coffees = station?.coffee?.filter(Boolean) || [];
  if (QS.has('standin') || !atmAt?.obj) { try { const u = await (await import('../../town/station-atm.js')).makeAtm(); atmAt = { x: 357, y: .15, z: 4, yaw: -PI / 2, obj: u }; standin.push(atmAt); } catch (e) { console.warn('cafe: no ATM', e.message); atmAt = null; } }
  if (QS.has('standin') || !coffees.some(c => c.kind === 'self' && c.obj)) { try { const u = await (await import('../../town/station-coffee.js')).makeCoffee(), at = { kind: 'self', x: 357, y: .15, z: 8.5, yaw: -PI / 2, obj: u }; coffees = [at, ...coffees.filter(c => c.kind !== 'self')]; standin.push(at); } catch (e) { console.warn('cafe: no coffee unit', e.message); } }
  for (const s of standin) { s.obj.group.position.set(s.x, s.y, s.z); s.obj.group.rotation.y = s.yaw; S.add(s.obj.group); }
  if (atmAt?.obj) addPlace('atm', atmAt, { unit: atmAt.obj, sz: .66 });
  let ledges = null;
  for (const c of coffees) {
    if (c.kind === 'self' && c.obj) addPlace('self', c, { unit: c.obj, sx: -.1, sz: .66 });
    else if (c.kind === 'barista') {
      const kiosk = abs(c.x - 355.4) < 1.5 && c.z < -15; // the kiosk has a real counter; the cafe fronts get a small serving ledge
      const pl = addPlace('barista', c, { kiosk, sz: kiosk ? .48 : .72 });
      pl.serve = toWorld(pl, 0, kiosk ? 1.065 : 1.075, kiosk ? -.18 : .14, new THREE.Vector3());
      if (!kiosk) (ledges ||= []).push(pl);
    }
  }
  if (!places.length) return null;

  // the serving ledges at the cafe fronts: a timber shelf on brackets, a brass frame and a card
  if (ledges) {
    const A = atlas(512), card = A.cell(320, 120, (g, W, H) => { g.fillStyle = '#2b1a10'; g.fillRect(0, 0, W, H); text(g, 'اطلب من هنا', W / 2, 42, 40, '#f3d9a4'); text(g, 'ORDER HERE', W / 2, 92, 28, '#fff'); });
    const So = new Solid(), Lb = new Solid();
    for (const pl of ledges) {
      So.base = Lb.base = new THREE.Matrix4().makeRotationY(pl.yaw).setPosition(pl.x, pl.y, pl.z);
      So.box(1.0, .045, .28, { c: 0x8a5a34, r: .45, p: PAT.wood }, [0, 1.052, .14], .012);
      for (const x of [-.38, .38]) { So.box(.02, .2, .02, { c: 0x1c1d1f, r: .4, m: .6 }, [x, .93, .08], .003); So.box(.02, .02, .2, { c: 0x1c1d1f, r: .4, m: .6 }, [x, 1.02, .12], .003); }
      for (const x of [-.46, .46]) So.box(.035, .72, .03, { c: 0xc9973f, r: .3, m: .9, p: PAT.brushed }, [x, 1.43, .09], .006);
      So.box(.96, .035, .03, { c: 0xc9973f, r: .3, m: .9, p: PAT.brushed }, [0, 1.79, .09], .006);
      So.box(.55, .22, .02, { c: 0x2b1a10, r: .6 }, [0, 1.93, .1], .006); Lb.decal(card, .5, .1875, [0, 1.93, .1115], null, { g: .7 });
    }
    So.base = Lb.base = null;
    const g = new THREE.Group(); g.name = 'cafe-ledges'; g.add(So.mesh(material({ lit: .06 }), 'ledges', false), Lb.mesh(material({ map: A.tex, lit: .05 }), 'ledge-cards', false)); g.visible = false; S.add(g); ledges.group = g;
  }
  let mx = 0, mz = 0; for (const p of places) { mx += p.x / places.length; mz += p.z / places.length; }

  // ---- state
  const arms = makeArms(ctx), ui = makeUI(Q.box, code => press(code));
  let use = null, near = null, hold = null, sit = null, seat = null, camK = 0, clock = 0, chew = 0, far = true, items = null, sel = 0, sugar = 1, noteText = '', noteT = 0, pending = 0;
  const V = new THREE.Vector3(), W = new THREE.Vector3(), H = new THREE.Vector3(), D = new THREE.Vector3(), G = new THREE.Vector3(), camPos = new THREE.Vector3(), camAt = new THREE.Vector3(), camSm = new THREE.Vector3(), atSm = new THREE.Vector3(), look = new THREE.Vector3(), EU = new THREE.Euler(0, 0, 0, 'YXZ');
  const money = () => { const m = Q.mem.money; return Number.isFinite(m) ? m : START; };
  const bank = () => { const b = Q.mem.bank; return Number.isFinite(b) ? b : BANK; };
  const say = (ar, en, s = 2.4) => Q.say(rtl(ar), en, s);
  const foodS = () => Q.parts.food?.debug.state, martS = () => Q.parts.mart?.debug?.state;
  const otherPrompt = () => !Q.now && !st.riding && Q.places.some(p => p.on && hypot(st.x - p.x, st.z - p.z) + abs(st.base + st.y - p.y) * .7 < 2.6);
  const busyElsewhere = () => { const f = foodS(), m = martS(); return !!(f && (f.buy || f.hold) || m && (m.hold || m.act || m.till)); }; // a basket on his arm is no hindrance: he puts it down beside him
  const stuff = () => items || (items = (() => { const o = { card: makeCard(), notes: makeNotes(), receipt: makeReceipt(), steam: makeSteam(), cup: null }; S.add(o.card, o.notes, o.receipt, o.steam.group); return o; })());
  const dropCup = () => { if (items?.cup) { S.remove(items.cup); items.cup.dispose(); items.cup = null; } };
  const newCup = d => { stuff(); dropCup(); const c = makeCup(d.size, d.id); c.lid.visible = false; c.visible = false; S.add(c); items.cup = c; return c; };
  const putAway = () => { if (!items) return; items.card.visible = items.notes.visible = items.receipt.visible = false; items.steam.set(V, 0); items.steam.group.visible = false; };

  // ---- money: the one moment it moves
  function commit(kind, amt) {
    const c = money(), b = bank();
    if (kind === 'withdraw') { if (b < amt) return false; Q.mem.bank = b - amt; Q.mem.money = c + amt; }
    else { if (c < amt) return false; Q.mem.money = c - amt; Q.mem.bank = b + amt; }
    Q.save(); return true;
  }

  // ---- a glowing place on the floor before each of them: stand on it and it starts
  for (const pl of places) pl.spot = makeSpot(S, { x: pl.stand.x, y: pl.y, z: pl.stand.z, r: .5 });

  // ---- starting and leaving
  custom.cafeuse = { free: true, step() { st.vx = st.vz = st.vy = 0; st.an = st.roll = 0; return use?.walking ? ctx.gait(use.ph % 1, .9) : P.stand; } };
  custom.cafesit = { free: true, ghost: true, step() { st.vx = st.vz = st.vy = 0; st.an = st.roll = 0; return sit && !sit.up ? CLIPS.sit.f((clock / 5) % 1) : P.stand; } };
  function start(pl) {
    use = { pl, phase: 'walk', t: 0, x: st.x, z: st.z, yaw0: st.yaw, ph: 0, walking: false, sx: pl.sx || 0, to: pl.sx || 0, menu: 'main', amount: 0, card: false, drink: null, k: 0 };
    pl.spot.disarm(); near = null; sel = 0; noteText = ''; pending = 0; stuff(); putAway(); st.vx = st.vz = 0; ctx.go('cafeuse', .2);
    camShot(true);
  }
  const next = ph => { use.phase = ph; use.t = 0; };
  function end(broken) {
    if (!use) return; const u = use; use = null; putAway(); arms.clear(); if (items && !hold) dropCup();
    if (u.pl.type === 'atm') { u.pl.unit.screen.draw({ view: 'idle' }); u.pl.unit.shutter(0); u.pl.unit.press(u.key ?? -1, 0); if (pending) say('الفلوس في جيبك', 'The cash is in your pocket', 2); }
    if (u.pl.type === 'self') { u.pl.unit.pour(0); u.pl.unit.screen.draw(); }
    pending = 0; ui.panel(null);
    if (!broken && st.mode === 'cafeuse') ctx.go('ground', .2);
  }
  // X: at the machine, ask for the card back first; a second X walks off
  function cancel() {
    const u = use; if (!u) return;
    if (u.pl.type !== 'atm' || u.phase === 'eject' || !u.card) return end();
    u.pl.unit.shutter(0); u.pl.unit.press(u.key ?? -1, 0); items.notes.visible = items.receipt.visible = false;
    pending = 0; next('eject');
  }

  // ---- what can be chosen right now
  function options() {
    const u = use; if (!u) return null;
    if (u.pl.type === 'atm') {
      if (u.phase !== 'menu') return null;
      if (u.menu === 'main') return [{ en: 'Withdraw', ar: 'سحب', go: () => { u.menu = 'withdraw'; u.note = ''; sel = 0; } }, { en: 'Deposit', ar: 'إيداع', go: () => { u.menu = 'deposit'; u.note = ''; sel = 0; } }, { en: 'Balance', ar: 'الرصيد', go: () => { u.menu = 'balance'; u.note = ''; sel = 0; } }, { en: 'Exit', ar: 'خروج', go: () => cancel() }];
      if (u.menu === 'balance') return [{ en: 'Back', ar: 'رجوع', go: () => { u.menu = 'main'; sel = 2; } }, { en: 'Exit', ar: 'خروج', go: () => cancel() }];
      const kind = u.menu;
      return [...AMOUNTS.map(a => ({ en: a + ' EGP', ar: a + ' جنيه', go: () => {
        if (kind === 'withdraw' && bank() < a) { u.note = 'رصيد غير كافٍ · Not enough balance'; return; }
        if (kind === 'deposit' && money() < a) { u.note = 'النقود غير كافية · Not enough cash on you'; return; }
        u.amount = a; u.note = ''; u.fed = false; items.notes.setAmount(a); next(kind === 'withdraw' ? 'busy' : 'feed'); } })), { en: 'Back', ar: 'رجوع', go: () => { u.menu = 'main'; u.note = ''; sel = kind === 'withdraw' ? 0 : 1; } }];
    }
    if (u.phase !== 'choose') return null;
    return DRINKS.map(d => ({ en: d.en, ar: d.ar, price: d.price, go: () => order(d) }));
  }
  function order(d) {
    const u = use; if (money() < d.price) { say('الفلوس مش كفاية', 'Not enough cash: use the ATM by the shop', 3); noteText = 'You are ' + (d.price - money()) + ' EGP short'; noteT = 4; return; }
    u.drink = d; u.sugar = sugar; newCup(d); noteText = '';
    if (u.pl.type === 'self') next('grab');
    else { next('order'); say('حاضر، ' + d.ar + ' ' + SUGAR[sugar].split(' ')[0], 'Coming up', 2); }
  }
  function confirm(i = sel) { const o = options(); if (!o || !o[i]) return false; sel = i; if (use.pl.type === 'atm') use.tap = .45; o[i].go(); return true; }

  // ---- the cup: carrying, sipping
  function takeSip() { if (!hold || hold.bite || hold.toss !== undefined || hold.calm < .4) return false; hold.bite = { t: 0, done: false }; return true; }
  function sipped() {
    hold.sips++; const C = ctx.mods.find(m => m.C)?.C; if (C) C.health = min(100, C.health + HEAL); chew = .9;
    if (hold.sips === 1) say('يا سلام!', hold.sugar === 0 ? 'Strong and unsweetened, just right' : 'Now that is good', 1.8);
  }
  const dropHold = () => { hold = null; dropCup(); if (items) items.steam.set(V, 0); };

  // ---- sitting down
  function findSeat() {
    let best = null, bd = 1.15;
    for (const s of street.seats) { const d = hypot(s.x - st.x, s.z - st.z); if (d < bd && !s.taken && abs(s.y - .47 - (st.base + st.y)) < .35) { bd = d; best = s; } }
    return best;
  }
  function sitDown(s) {
    s.taken = true; sit = { s, t: 0, x: st.x, z: st.z, yaw0: st.yaw, h: st.base + st.y, up: false }; seat = null; st.vx = st.vz = 0; ctx.go('cafesit', .5);
  }
  function getUp() { if (!sit || sit.up) return; sit.up = true; sit.t = 0; ctx.go('cafesit', .35); }
  function freeSeat(broken) { if (!sit) return; sit.s.taken = false; sit = null; if (!broken && st.mode === 'cafesit') ctx.go('ground', .2); }

  // ---- keys
  const DIGIT = /^(Digit|Numpad)([1-9])$/, MOVE = /^Key[WASD]$/;
  function press(code) { return key(code, true); }
  function key(code, down) {
    if (!down) return false;
    if (use) {
      if (MOVE.test(code)) { end(); return false; }
      if (code === 'KeyX' || code === 'Escape') { cancel(); return true; }
      const o = options(), m = DIGIT.exec(code), two = use.pl.type === 'atm';
      if (code.startsWith('Arrow')) {
        if (o) { const n = o.length, step = code === 'ArrowUp' ? (two ? -2 : -1) : code === 'ArrowDown' ? (two ? 2 : 1) : 0;
          if (step) sel = ((sel + step) % n + n) % n;
          else if (two) sel = (sel + (code === 'ArrowLeft' ? -1 : 1) + n) % n;
          else sugar = (sugar + (code === 'ArrowLeft' ? 2 : 1)) % 3; }
        return true;
      }
      if (m) { if (o && +m[2] <= o.length) sel = +m[2] - 1; return true; }
      if (code === 'KeyG' || code === 'Enter') { confirm(); return true; }
      return ['Space', 'KeyF', 'KeyJ', 'KeyK', 'KeyH'].includes(code);
    }
    if (sit) {
      if (code === 'KeyG') { takeSip(); return true; }
      if (MOVE.test(code) || code.startsWith('Arrow') || code === 'Space' || code === 'KeyX') { getUp(); return code === 'Space' || code === 'KeyX'; }
      return ['KeyF', 'KeyJ', 'KeyK', 'KeyH', 'KeyE', 'KeyR'].includes(code);
    }
    if (code !== 'KeyG') return false;
    if (near) { start(near); return true; }
    if (!hold || st.mode !== 'ground' && st.mode !== 'martshop' || st.riding) return false;
    if (foodS()?.near || otherPrompt() || martS()?.focus) return false;
    if (seat) { sitDown(seat); return true; }
    return takeSip() || !!hold.bite;
  }

  // ---- every step
  function step(dt, inp) {
    clock += dt; noteT = max(0, noteT - dt);
    far = abs(st.x - mx) > 45 || abs(st.z - mz) > 55;
    if (hold) {
      if (st.mode === 'out') dropHold();
      else { const ok = sit || (st.mode === 'ground' || st.mode === 'martshop') && !st.riding && hypot(st.vx, st.vz) < 3.6 && !(st.combat > 0 && !mart?.inside(st.x, st.z)) && !busyElsewhere(); hold.calm = ok ? hold.calm + dt : 0; if (!ok) hold.bite = null; hold.w = ok ? min(1, hold.w + dt * 3.5) : max(0, hold.w - dt * 8);
        const b = hold.bite; if (b) { b.t += dt; if (!b.done && b.t > .85) { b.done = true; sipped(); } if (b.t > 1.7) { hold.bite = null; if (hold.sips >= SIPS) hold.toss = 0; } }
        if (hold.toss !== undefined) { hold.toss += dt; if (hold.toss > .8) dropHold(); } }
    }
    if (sit) {
      if (st.mode !== 'cafesit') return freeSeat(true);
      const s = sit.s; sit.t += dt;
      const k = sit.up ? 1 - ss(0, .45, sit.t) : ss(0, .5, sit.t);
      st.x = sit.x + (s.x - sit.x) * k; st.z = sit.z + (s.z - sit.z) * k; st.yaw = sit.yaw0 + wrap(s.yaw - sit.yaw0) * (sit.up ? 1 : k);
      st.base = city.floor(st.x, st.z, sit.h + .05); st.y = sit.h + (s.y - .45 - sit.h) * k - st.base; st.vy = 0;
      if (!sit.up && sit.t > .4 && hypot(st.stick[0], st.stick[1]) > .5) getUp();
      if (sit.up && sit.t > .5) { st.y = 0; freeSeat(); }
      return;
    }
    if (use) {
      if (st.mode !== 'cafeuse') return end(true); // knocked down or pulled away
      if (hypot(st.stick[0], st.stick[1]) > .6) return end();
      run(dt);
      return;
    }
    near = null; seat = null; let hit = null; const okNow = !far && (st.mode === 'ground' || st.mode === 'martshop') && !st.riding && !Q.now && !busyElsewhere();
    if (!far) for (const pl of places) if (pl.spot.step(dt, st, okNow)) hit = pl;
    if (hit) { if (hold && hit.type !== 'atm') say('خلّص الكوباية دي الأول', 'Finish this cup first', 2); else return start(hit); }
    if (far) return;
    const ground = (st.mode === 'ground' || st.mode === 'martshop') && !st.riding && !(st.combat > 0 && !mart?.inside(st.x, st.z));
    if (!ground || Q.now || hypot(st.vx, st.vz) > 3) return;
    if (hold && hypot(st.vx, st.vz) < 2.2) seat = findSeat();
    if (otherPrompt() || busyElsewhere() || foodS()?.near) return;
    let d = 1.05;
    for (const pl of places) { if (hold && pl.type !== 'atm') continue; const e = hypot(st.x - pl.stand.x, st.z - pl.stand.z) + abs(st.base + st.y - pl.y) * .7; if (e < d) { d = e; near = pl; } }
  }

  // ---- the sequences
  function run(dt) {
    const u = use, pl = u.pl; u.t += dt; const t = u.t;
    // stand in front of the thing; step along the counter when the next thing is further along
    const want = pl.type === 'self' ? u.to : pl.sx || 0, gap = want - u.sx;
    u.sx += cl(gap, -dt * 1.1, dt * 1.1); u.walking = abs(gap) > .05 || u.phase === 'walk' && hypot(u.x - pl.stand.x, u.z - pl.stand.z) > .15; if (u.walking) u.ph += dt * 1.1;
    toWorld(pl, u.sx, 0, pl.sz, W);
    const k = u.phase === 'walk' ? ss(0, .45, t) : 1; st.x = u.x + (W.x - u.x) * k; st.z = u.z + (W.z - u.z) * k; st.yaw = u.yaw0 + wrap(pl.face - u.yaw0) * k;
    if (u.tap > 0) u.tap -= dt;
    if (pl.type === 'atm') atm(u, t); else if (pl.type === 'self') self(u, t); else barista(u, t);
    if (use) camShot(false, dt);
  }
  function atm(u, t) {
    const unit = u.pl.unit;
    switch (u.phase) {
      case 'walk': if (t > .45) next('card'); break;
      case 'card': if (t > 1.05) u.card = true; if (t > 1.65) next('pin'); break;
      case 'pin': {
        const n = Math.floor((t - .55) / .5), f = (t - .55) % .5;
        const i = t > .55 && n < 4 ? PIN_KEYS[n] : -1; if (u.key !== undefined && u.key !== i) unit.press(u.key, 0); if (i >= 0) unit.press(i, f > .12 && f < .3 ? 1 : 0); u.key = i;
        u.stars = t > .55 ? min(4, n + (f > .2 ? 1 : 0)) : 0; if (t > 2.85) { next('menu'); u.menu = 'main'; sel = 0; }
        break; }
      case 'busy': if (t > 1.5) { if (commit('withdraw', u.amount)) { pending = u.amount; next('cash'); } else { u.note = 'رصيد غير كافٍ · Not enough balance'; next('menu'); } } break;
      case 'cash': if (t > 1.45) pending = 0; if (t > 2.7) { items.receipt.write('withdraw', u.amount, bank()); next('receipt'); } break;
      case 'feed':
        if (t > 1.7 && !u.fed) { u.fed = true; if (!commit('deposit', u.amount)) { u.note = 'النقود غير كافية · Not enough cash'; next('menu'); break; } }
        if (t > 2.6) { items.receipt.write('deposit', u.amount, bank()); next('receipt'); } break;
      case 'receipt': if (t > 2.0) { u.note = 'تمت العملية · Done. Balance ' + bank() + ' EGP'; u.menu = 'main'; sel = 3; next('menu'); } break;
      case 'eject': if (t > 1.8) { say('مع السلامة', 'Goodbye', 1.4); end(); } break;
    }
  }
  function self(u, t) {
    const unit = u.pl.unit, d = u.drink;
    switch (u.phase) {
      case 'walk': if (t > .45) { next('choose'); sel = 0; } break;
      case 'grab': if (t > 1.5) { u.to = .2; next('pour'); } break;
      case 'pour': { const k = cl((t - .5) / d.pour); u.k = k; const on = t > .5 && t < .5 + d.pour;
        items.cup.setFill(k * .93);
        unit.pour(on ? ss(0, .15, t - .5) * (1 - ss(d.pour - .2, d.pour, t - .5)) : 0, d.milk && k > .4 ? d.milk : d.flow, unit.anchors.machine.y + .01 + SIZES[d.size].h * (.08 + .85 * k));
        if (t > d.pour + 1.1) { u.to = .12; next('lid'); } break; }
      case 'lid': if (t > 1.6) { u.to = -.34; next('pay'); } break;
      case 'pay': if (t > 1.15 && !u.paid) { if (money() < d.price) { say('الفلوس مش كفاية', 'Not enough cash', 2); end(); return; } pay(u); } if (t > 1.7) { u.to = -.2; next('take'); } break;
      case 'take': if (t > 1.1) { say('بالهنا والشفا', 'G to sip', 2); end(); } break;
    }
  }
  function barista(u, t) {
    const call = d => city.parts.people?.act?.(u.pl.x, u.pl.z - 1.2, 'give', d);
    switch (u.phase) {
      case 'walk': if (t > .45) { next('choose'); sel = 0; say('أهلاً يا فندم، تشرب إيه؟', 'Welcome! What will you have?', 2.6); call(2); } break;
      case 'order': if (t > 1.5) { next('make'); say('ثواني وتكون جاهزة', 'One moment', 2.4); call(3.4); } break;
      case 'make': if (t > 3.6) { next('hand'); say('اتفضل، بالهنا', 'Here you are', 2); } break;
      case 'hand': if (t > 1.25 && !u.paid) { if (money() < u.drink.price) { end(); return; } pay(u); } if (t > 2.1) end(); break;
    }
  }
  // paid and his, in the same instant
  function pay(u) {
    u.paid = true; const d = u.drink; Q.mem.money = money() - d.price; Q.save();
    hold = { id: d.id, sips: 0, w: 1, calm: 0, sugar: u.sugar, cold: !!d.cold };
    items.cup.lid.visible = true; items.cup.setFill(.9);
  }

  // ---- the camera: over his shoulder, closer for the pour
  function camShot(first, dt) {
    const u = use, pl = u.pl; let p, a;
    if (pl.type === 'atm') { p = [1.0, 1.93, 1.3]; a = [-.02, 1.33, .18]; if (u.phase === 'cash' || u.phase === 'feed') { p = [1.02, 1.6, 1.05]; a = [-.03, 1.03, .3]; } }
    else if (pl.type === 'self') { p = [.95, 1.95, 1.75]; a = [-.15, 1.18, .05]; if (u.phase === 'pour') { p = [-.82, 1.52, .98]; a = [-.27, 1.17, .08]; } else if (u.phase === 'pay') { p = [.5, 1.85, 1.5]; a = [-.4, 1.05, .15]; } }
    else { p = [.95, 1.8, pl.sz + 1.15]; a = [-.05, 1.2, pl.kiosk ? -.15 : .1]; }
    toWorld(pl, a[0], a[1], a[2], camAt); toWorld(pl, p[0], p[1], p[2], camPos);
    let free = city.ray(camAt.x, camAt.y, camAt.z, camPos.x, camPos.y, camPos.z);
    if (free < .8) { toWorld(pl, -p[0], p[1], p[2], G); const f = city.ray(camAt.x, camAt.y, camAt.z, G.x, G.y, G.z); if (f > free + .1) { camPos.copy(G); free = f; } if (free < 1) camPos.lerp(camAt, 1 - max(.55, free - .05)); }
    if (first) { if (camK < .05) { camSm.copy(camPos); atSm.copy(camAt); } }
    else { const e = 1 - exp(-(dt || 0) * 4.2); camSm.lerp(camPos, e); atSm.lerp(camAt, e); }
  }

  // ---- what is seen: arms, things in hand and on the machine
  const setQ = (o, yaw, rx = 0, rz = 0) => { EU.set(rx, yaw, rz); o.quaternion.setFromEuler(EU); };
  const POCKET = [-.2, .98, .06];
  // aim the right hand at a world point, by k from the pocket
  function handTo(world, k, w, ey = -1.3, c = .55) { arms.toLocal(world, D); arms.R.w = w; arms.R.p.set(POCKET[0] + (D.x - POCKET[0]) * k, POCKET[1] + (D.y - POCKET[1]) * k, POCKET[2] + (D.z - POCKET[2]) * k); arms.R.ey = ey; arms.R.c = c; }
  const inHand = (obj, yaw, dy = 0, rx = 0) => { arms.grip('R', obj.position); obj.position.y += dy; setQ(obj, yaw, rx); obj.visible = true; };
  let after = null; // placed once the arm is posed

  function dressAtm(u) {
    const pl = u.pl, unit = pl.unit, t = u.t, sl = unit.slots, yaw = pl.yaw, at = (v, dx, dy, dz, out = H) => toWorld(pl, v.x + dx, v.y + dy, v.z + dz, out);
    const scr = {};
    unit.shutter(0); items.card.visible = items.notes.visible = items.receipt.visible = false;
    if (u.phase === 'walk') scr.view = 'idle';
    else if (u.phase === 'card') {
      scr.view = 'idle';
      const up = ss(.4, 1.0, t), inn = ss(1.05, 1.4, t);
      at(sl.card, 0, 0, t > 1.05 ? .075 - .05 * inn : .075);
      handTo(H, up, ss(0, .3, t) * (1 - ss(1.4, 1.65, t)));
      if (t > .3 && t < 1.05) after = () => inHand(items.card, yaw);
      else if (t >= 1.05 && t < 1.45) { at(sl.card, 0, 0, .045 - .09 * inn, items.card.position); setQ(items.card, yaw); items.card.visible = true; }
    } else if (u.phase === 'pin') {
      Object.assign(scr, { view: 'pin', stars: u.stars || 0 });
      const n = max(0, min(3, Math.floor((t - .55) / .5))), k = u.key >= 0 ? unit.keys[u.key].p : sl.pad;
      const prev = n > 0 ? unit.keys[PIN_KEYS[n - 1]].p : sl.pad, m = ss(0, .14, (t - .55) % .5);
      W.copy(prev).lerp(k, t < .55 ? 1 : m); const dip = u.key >= 0 ? sin(PI * cl(((t - .55) % .5 - .08) / .26)) : 0;
      at(W, -.005, .045 - .028 * dip, .035); handTo(H, ss(0, .45, t), ss(0, .3, t) * (1 - ss(2.55, 2.85, t)), -1.4, .72); arms.o.np = .12;
    } else if (u.phase === 'menu') {
      const o = options() || [], list = o.map(x => ({ ar: x.ar, en: x.en }));
      if (u.menu === 'balance') Object.assign(scr, { view: 'info', options: list, sel, ar: 'رصيدك الحالي ' + bank() + ' جنيه', en: 'Your balance: ' + bank() + ' EGP', sub: 'Cash on you: ' + money() + ' EGP' });
      else Object.assign(scr, { view: 'menu', options: list, sel, ar: u.menu === 'main' ? 'اختر العملية' : u.menu === 'withdraw' ? 'اختر المبلغ للسحب' : 'اختر المبلغ للإيداع', en: u.menu === 'main' ? 'Choose a service' : u.menu === 'withdraw' ? 'Choose an amount to withdraw' : 'Choose an amount to deposit', sub: u.note || '' });
      at(sl.pad, .02, .035, .02); handTo(H, 1, .85, -1.4, .7);
      if (u.tap > 0) { const s = sin(PI * cl(1 - u.tap / .45)); toWorld(pl, sel % 2 ? .2 : -.28, 1.45 - .045 * (sel >> 1), .22, W); arms.toLocal(W, D); arms.R.p.lerp(D, s); }
    } else if (u.phase === 'busy') { Object.assign(scr, { view: 'busy', ar: 'من فضلك انتظر', en: 'Please wait', dot: Math.floor(t * 4) % 5 }); at(sl.pad, .02, .035, .02); handTo(H, 1, .85 * (1 - ss(.3, .9, t))); }
    else if (u.phase === 'cash') {
      Object.assign(scr, { view: 'cash', ar: 'خد فلوسك', en: 'Please take your cash', big: u.amount + ' EGP', sub: '' });
      unit.shutter(ss(0, .35, t) * (1 - ss(1.9, 2.3, t)));
      if (t > .25 && t < 1.45) { at(sl.cash, 0, -.008, -.06 + .1 * ss(.3, .85, t), items.notes.position); setQ(items.notes, yaw, .1); items.notes.visible = true; }
      const reach = ss(.75, 1.4, t) * (1 - ss(1.6, 2.35, t)); at(sl.cash, -.03, .012, .08);
      handTo(H, reach, ss(.55, .9, t) * (1 - ss(2.3, 2.65, t)), -1.0, t > 1.4 ? .85 : .4); arms.o.sp = .22 * reach; arms.o.np = .14 * reach;
      if (t >= 1.45 && t < 2.25) after = () => inHand(items.notes, yaw, .01, .5);
    } else if (u.phase === 'feed') {
      Object.assign(scr, { view: 'cash', ar: 'ضع النقود', en: 'Insert your cash', big: u.amount + ' EGP' });
      unit.shutter(ss(.15, .5, t) * (1 - ss(1.95, 2.35, t)));
      const reach = ss(.5, 1.3, t) * (1 - ss(1.7, 2.2, t)); at(sl.cash, -.03, .012, .085);
      handTo(H, reach, ss(0, .35, t) * (1 - ss(2.2, 2.55, t)), -1.0, .7); arms.o.sp = .22 * reach; arms.o.np = .14 * reach;
      if (t > .3 && t < 1.35) after = () => inHand(items.notes, yaw, .01, .5);
      else if (t >= 1.35 && t < 1.9) { at(sl.cash, 0, -.008, .045 - .11 * ss(1.35, 1.85, t), items.notes.position); setQ(items.notes, yaw, .1); items.notes.visible = true; }
    } else if (u.phase === 'receipt') {
      Object.assign(scr, { view: 'receipt', ar: 'خد الإيصال', en: 'Take your receipt', sub: 'الرصيد · Balance ' + bank() + ' EGP' });
      if (t < 1.25) { at(sl.receipt, 0, 0, .002, items.receipt.position); setQ(items.receipt, yaw, -1.15); items.receipt.scale.set(1, max(.02, ss(0, .8, t)), 1); items.receipt.visible = true; }
      const reach = ss(.6, 1.2, t) * (1 - ss(1.3, 1.9, t)); at(sl.receipt, -.02, -.03, .09); handTo(H, reach, ss(.45, .7, t) * (1 - ss(1.8, 2.0, t)), -1.5, .7);
      if (t >= 1.25 && t < 1.85) after = () => { items.receipt.scale.set(1, 1, 1); inHand(items.receipt, yaw, .09); };
    } else if (u.phase === 'eject') {
      Object.assign(scr, { view: 'bye', ar: 'خد بطاقتك', en: 'Please take your card', sub: 'شكراً لك · Thank you' });
      if (t < 1.0) { at(sl.card, 0, 0, -.045 + .085 * ss(0, .45, t), items.card.position); setQ(items.card, yaw); items.card.visible = true; }
      const reach = ss(.4, .95, t) * (1 - ss(1.1, 1.65, t)); at(sl.card, 0, 0, .09); handTo(H, reach, ss(.2, .5, t) * (1 - ss(1.55, 1.8, t)), -1.4, .7);
      if (t >= 1.0 && t < 1.6) after = () => inHand(items.card, yaw);
    }
    unit.screen.draw(scr);
  }

  function dressSelf(u) {
    const pl = u.pl, unit = pl.unit, t = u.t, an = unit.anchors, d = u.drink, cup = items.cup, yaw = pl.yaw, at = (v, out, dy = 0, dz = 0) => toWorld(pl, v.x, v.y + dy, v.z + dz, out);
    items.steam.set(V, 0);
    if (!d || !cup) { unit.screen.draw(); return; }
    let scr = {};
    const h = cup.top, under = out => at(an.machine, out), mine = out => toWorld({ x: st.x, y: st.base + st.y, z: st.z, yaw: st.yaw }, -.23, 1.12, .3, out);
    const held = () => { arms.grip('R', G); cup.position.copy(G); cup.position.y -= h * .5; setQ(cup, yaw); cup.visible = true; };
    const onTray = () => { under(cup.position); setQ(cup, yaw); cup.visible = true; };
    if (u.phase === 'grab') {
      scr = { ar: d.ar, en: d.en, sub: 'Place your cup' };
      const reach = ss(0, .5, t), over = ss(.55, 1.2, t);
      at(an.cups, H, -.02); under(W); W.y += h * .5; H.lerp(W, over); H.y += .06 * sin(PI * over);
      handTo(H, reach * (1 - ss(1.2, 1.5, t)), ss(0, .3, t) * (1 - ss(1.3, 1.5, t)), -1.1, .65); arms.o.sp = .2 * reach * (1 - ss(1.2, 1.5, t)); arms.o.np = .12;
      if (t > .5 && t <= 1.2) after = () => { held(); under(W); cup.position.lerp(W, ss(1.0, 1.2, t)); };
      else if (t > 1.2) onTray();
    } else if (u.phase === 'pour') {
      scr = { ar: d.ar, en: d.en, sub: SUGAR[u.sugar], progress: Math.round(u.k * 50) / 50 };
      onTray();
      if (!d.cold && u.k > .12) { W.copy(cup.position); W.y += h * (.1 + .85 * u.k); items.steam.set(W, min(1, (u.k - .12) * 2.5)); }
      arms.o.np = .1;
    } else if (u.phase === 'lid') {
      scr = { ar: 'جاهز', en: 'Ready', sub: 'غطاء · Lid on' };
      onTray();
      const a = ss(0, .55, t), b = ss(.6, 1.1, t);
      at(an.lids, H, .02); under(W); W.y += h + .06; H.lerp(W, b); H.y += .08 * sin(PI * b) - .045 * ss(1.0, 1.2, t);
      handTo(H, a * (1 - ss(1.3, 1.6, t)), ss(0, .3, t) * (1 - ss(1.4, 1.6, t)), -1.0, .6); arms.o.sp = .26 * a * (1 - ss(1.3, 1.6, t)); arms.o.np = .12;
      cup.lid.visible = t > .55; cup.lid.position.set(0, t > .55 && t < 1.2 ? .1 * (1 - ss(.7, 1.2, t)) : 0, 0); // it comes down onto the rim with his hand
      if (!d.cold && t < .6) { W.copy(cup.position); W.y += h; items.steam.set(W, 1); }
    } else if (u.phase === 'pay') {
      scr = { ar: 'ادفع ' + d.price + ' جنيه', en: 'Pay ' + d.price + ' EGP', sub: 'Cash in the slot' };
      cup.lid.position.set(0, 0, 0); cup.lid.visible = true; onTray();
      const reach = ss(.35, 1.0, t) * (1 - ss(1.2, 1.6, t)); at(an.pay, H, .02, .03); items.notes.setAmount(d.price > 50 ? 100 : 50);
      handTo(H, reach, ss(0, .3, t) * (1 - ss(1.5, 1.7, t)), -1.0, .6); arms.o.sp = .2 * reach;
      items.notes.visible = false;
      if (t > .25 && t < 1.15) after = () => inHand(items.notes, yaw, .01, .5);
    } else if (u.phase === 'take') {
      scr = { ar: 'بالهنا والشفا', en: 'Enjoy', sub: '' }; items.notes.visible = false;
      const a = ss(0, .45, t), b = ss(.55, 1.05, t); under(H); H.y += h * .5; mine(W); H.lerp(W, b);
      handTo(H, a, ss(0, .25, t), -1.3, .5 + .2 * a); arms.o.sp = .2 * a * (1 - b);
      if (t < .45) onTray(); else after = held;
    }
    unit.screen.draw(scr);
  }

  function dressBarista(u) {
    const pl = u.pl, t = u.t, d = u.drink, cup = items.cup, s = pl.serve, yaw = pl.yaw;
    items.steam.set(V, 0);
    if (!d || !cup) return;
    const h = cup.top;
    if (u.phase === 'order') {
      items.notes.setAmount(d.price > 50 ? 100 : 50); items.notes.visible = false;
      const reach = ss(.2, .8, t) * (1 - ss(1.0, 1.45, t)); H.copy(s); H.y += .03; handTo(H, reach, ss(0, .25, t) * (1 - ss(1.3, 1.5, t)), -1.1, .55); arms.o.sp = .2 * reach;
      if (t > .2 && t < .85) after = () => inHand(items.notes, yaw, .01, .5);
      else if (t >= .85 && t < 1.5) { items.notes.position.copy(s); items.notes.position.y += .004; setQ(items.notes, yaw + .2); items.notes.visible = true; }
    } else if (u.phase === 'make') {
      items.notes.visible = false;
      W.copy(s); W.y += .05; items.steam.set(W, ss(.4, 1.2, t) * (1 - ss(3.1, 3.6, t)));
    } else if (u.phase === 'hand') {
      cup.lid.visible = true; cup.setFill(.9);
      toWorld(pl, 0, s.y - pl.y, (pl.kiosk ? -.34 : .04) + (pl.kiosk ? .27 : .11) * ss(0, .6, t), cup.position); setQ(cup, yaw); cup.visible = true;
      const a = ss(.5, 1.15, t), back = ss(1.35, 1.95, t);
      H.copy(cup.position); H.y += h * .5; toWorld({ x: st.x, y: st.base + st.y, z: st.z, yaw: st.yaw }, -.23, 1.12, .3, W); H.lerp(W, back);
      handTo(H, a, ss(.35, .7, t), -1.3, t > 1.2 ? .7 : .35); arms.o.sp = .2 * a * (1 - back);
      if (t > 1.25) after = () => { arms.grip('R', G); cup.position.copy(G); cup.position.y -= h * .5; setQ(cup, yaw); cup.visible = true; };
      if (!d.cold) { W.copy(cup.position); W.y += h + .012; items.steam.set(W, .8); }
    }
  }

  // carrying and sipping
  function dressHold() {
    const cup = items.cup; if (!cup) return;
    if (hold.w <= .02 || !actor.visible) { cup.visible = false; items.steam.set(V, 0); return; }
    const h = cup.top, b = hold.bite;
    let k = 0, tilt = 0;
    if (b) { k = ss(0, .55, b.t) * (1 - ss(1.15, 1.65, b.t)); tilt = ss(.35, .7, b.t) * (1 - ss(1.1, 1.45, b.t)); }
    const bob = .012 * sin(st.ph * PI * 4) * cl(hypot(st.vx, st.vz) / 2);
    arms.R.w = hold.w; arms.R.ey = -1.3; arms.R.c = .72;
    arms.R.p.set(-.23, (sit ? .88 : 1.12) + bob, sit ? .36 : .3);
    if (k > 0) { hero.bone.head.getWorldPosition(H); arms.toLocal(H, D); D.x += -.02; D.y += -.05 - h * .46; D.z += .15; arms.R.p.lerp(D, k); arms.R.ey = -1.3 - 1.9 * k; arms.o.np = -.14 * tilt; }
    if (hold.toss !== undefined) { const s = ss(0, .35, hold.toss); arms.R.p.set(-.45, .84, .25); arms.R.w = hold.w * (1 - ss(.45, .8, hold.toss)); arms.R.c = .72 - .5 * s; }
    after = () => {
      if (hold.toss > .34) { cup.position.y -= .045; cup.rotation.z += .14; cup.visible = hold.toss < .7; items.steam.set(V, 0); return; }
      arms.grip('R', G); cup.position.copy(G); cup.position.y -= h * .46; setQ(cup, st.yaw, -.75 * tilt); cup.position.x += sin(st.yaw) * .03 * tilt; cup.position.z += cos(st.yaw) * .03 * tilt; cup.visible = true; cup.lid.position.set(0, 0, 0); cup.setFill(.9 - .85 * hold.sips / SIPS);
      if (!hold.cold) items.steam.set(W.set(0, h + .016, cup.size.r1 * .68).applyQuaternion(cup.quaternion).add(cup.position), (1 - hold.sips / (SIPS + 1)) * (b ? .3 : .8));
    };
  }

  function dress(dt) {
    after = null; arms.R.w = arms.L.w = arms.o.np = arms.o.sp = 0;
    if (use) { const t = use.pl.type; if (t === 'atm') { dressAtm(use); if (hold && items.cup) items.cup.visible = false; } else if (t === 'self') dressSelf(use); else dressBarista(use); }
    else if (hold) dressHold();
    if (chew > 0) { chew -= dt; arms.o.np += .03 * sin(clock * 15) * min(1, chew); }
    // the shopping bag stays in his other hand
    arms.pose(!!martS()?.bag?.length);
    after?.();
  }

  function hud() {
    if (TEST) return;
    ui.ask(near ? near.type === 'atm' ? { ar: 'ماكينة الصراف', en: 'Bardi Bank ATM', text: 'Cash ' + money() + ' EGP', verb: 'Use' } : near.type === 'self' ? { ar: 'ركن القهوة', en: 'Coffee corner', text: 'Self service, from 25 EGP', verb: 'Make a drink' } : { ar: 'القهوة', en: 'Coffee counter', text: 'Drinks from 25 EGP', verb: 'Order' } : null);
    const o = options();
    if (!use) ui.panel(null);
    else if (use.pl.type === 'atm') ui.panel({ en: 'Bardi Bank ATM', ar: 'بنك البردي', cash: money() - pending, bank: bank(), options: o || [], sel, two: true, ok: o ? 'Choose' : '', close: use.phase === 'eject' || !use.card ? 'Leave' : 'Take card', note: o ? use.note || 'Arrows or 1-' + o.length + ', then G. Walking away also leaves.' : use.phase === 'pin' ? 'Entering your PIN…' : use.phase === 'cash' ? 'Take your cash' : use.phase === 'receipt' ? 'Take your receipt' : 'One moment…', pick: i => { sel = i; confirm(i); } });
    else ui.panel({ en: use.pl.type === 'self' ? 'Bon El Balad' : 'Coffee counter', ar: use.pl.type === 'self' ? 'بُن البلد' : 'تشرب إيه؟', cash: money(), options: o || [], sel, sugar: o ? SUGAR : null, sugarSel: sugar, ok: o ? 'Order ' + DRINKS[sel].price + ' EGP' : '', close: o ? 'Leave' : 'Stop', note: noteT > 0 ? noteText : o ? 'Up/Down: drink. Left/Right: sugar.' : 'Preparing your ' + (use.drink?.en.toLowerCase() || 'drink') + '…', pick: i => { sel = i; confirm(i); }, sweet: i => { sugar = i; } });
    const carrying = hold && !use && hold.w > .5 && hold.toss === undefined;
    ui.eat(sit && !sit.up ? { g: hold && !hold.bite && hold.toss === undefined ? 'Sip (' + (SIPS - hold.sips) + ' left)' : null, w: 'Get up' } : carrying && !hold.bite && !near && !foodS()?.near ? { g: seat ? 'Sit down' : 'Sip (' + (SIPS - hold.sips) + ' left)', w: null } : null);
  }

  let shown = false;
  const api = {
    key, step,
    draw(dt, snap) {
      dt = min(dt || 0, .05);
      // units that the town does not look after
      for (const s of standin) s.obj.group.visible = hypot(st.x - s.x, st.z - s.z) < 90;
      if (ledges) ledges.group.visible = hypot(st.x - mx, st.z - mz) < 90;
      for (const pl of places) pl.spot.draw(dt, st, !use);
      const active = !!(use || sit || hold);
      if (!active && !shown && camK < .004 && far) return;
      shown = active;
      if (active) stuff();
      if (items) { dress(dt); items.steam.update(dt); }
      for (const s of standin) if (s.obj.group.visible) s.obj.update?.(dt);
      const want = use ? 1 : 0; camK += (want - camK) * (snap ? 1 : 1 - exp(-dt * (want ? 4.5 : 5.5)));
      if (camK > .004) { actor.visible = true; cam.getWorldDirection(look).multiplyScalar(2).add(cam.position); cam.position.lerp(camSm, camK); look.lerp(atSm, camK); cam.lookAt(look); cam.updateMatrixWorld(); }
      hud();
    },
    reset() { end(true); freeSeat(true); dropHold(); putAway(); camK = 0; near = null; seat = null; noteT = 0; ui.ask(null); ui.panel(null); ui.eat(null); for (const pl of places) pl.spot.reset(); },
    blur() { }
  };
  api.debug = { places, start, get state() { return { use: use && use.pl.type + ' ' + use.phase + ' ' + use.t.toFixed(2), menu: use?.menu, sel, near: near && near.type, money: money(), bank: bank(), pending, hold: hold && hold.id + ' ' + hold.sips, sit: !!sit, seat: !!seat, mode: st.mode, health: Math.round(ctx.mods.find(m => m.C)?.C.health ?? 0), x: +st.x.toFixed(2), z: +st.z.toFixed(2), camK: +camK.toFixed(2) }; } };
  return api;
}
