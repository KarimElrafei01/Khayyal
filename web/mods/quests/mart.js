// Shopping in UP Mart: look at a shelf, G takes one into the basket, the till rings it up, and outside he eats or drinks what he bought.
// The store (doors, fixtures, units on the shelves) is city.parts.street.mart (web/town/mart.js); this part only does what the player does.
// Test stand-in of the same shape: ?standin=1 (quests/mart/standin.js, never loaded in the normal game).
import * as THREE from 'three';
import { P } from '../../anim.js';
import { makeArms } from './mart/arms.js';
import { makeBasket, makeBag, makeLoad } from './mart/basket.js';
import { makeUI } from './mart/ui.js';
import { makeSpot } from './spot.js';

const MAX = 8, BITES = 5, HEAL = 14, START = 100; // BITES, HEAL and START as in food.js
const { sin, cos, PI, min, max, hypot, atan2, abs, exp } = Math, cl = (x, a = 0, b = 1) => min(b, max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, wrap = a => atan2(sin(a), cos(a));
const rtl = t => '\u200f' + t + '\u200f';
const DOWN = ['hurt', 'floored', 'out', 'knee', 'special'];

export async function make(ctx, Q) {
  const { S, cam, st, city, actor, hero, keys, custom, view, TEST } = ctx;
  if (!city) return null;
  const QS = new URLSearchParams(location.search), street = city.parts.street;
  let mart = street?.mart || street?.bigParts?.find(p => p.mart)?.mart, fake = false;
  if (!mart && QS.has('standin')) { mart = await (await import('./mart/standin.js')).makeStandin(ctx); fake = true; }
  if (!mart) return null;

  // the middle of the shop, to know when he is nowhere near
  let cx = 0, cz = 0; for (const f of mart.facings) { cx += f.x / mart.facings.length; cz += f.z / mart.facings.length; }
  const floorY = mart.y ?? city.floor(mart.doors.at.x, mart.doors.at.z, 1);

  // ---- the catalogue and the units, made when he first comes near
  let goods = null, info = null, loading = false, basketG = null, bagG = null, load = null, bagLoad = null, handG = null;
  async function ready() {
    if (loading) return; loading = true;
    try {
      if (!mart.goods && mart.load) await mart.load(); // one set of units and one atlas: the store's
      let list = mart.GOODS; if (!list) try { list = (await import('../../town/mart-goods.js')).GOODS; } catch (e) { list = (await import('../../town/mart-standin.js')).GOODS; } // the same choice the store makes
      const g = mart.goods || await (await import('../../town/mart-goods.js')).makeGoods();
      const by = new Map(list.map(i => [i.id, i])); info = id => by.get(id);
      basketG = makeBasket(); bagG = makeBag(); handG = new THREE.Mesh(new THREE.BufferGeometry(), g.material); handG.castShadow = true;
      for (const o of [basketG, bagG, handG]) { o.visible = false; S.add(o); }
      load = makeLoad(basketG, g, info, .13); bagLoad = makeLoad(bagG, g, info, .2); goods = g;
      bag(); // forget anything the catalogue no longer has
    } catch (e) { console.warn('quests: mart goods not loaded:', e.message); }
  }
  const showUnit = id => { const g = goods.geometry(id); handG.geometry = g; handG.material = g.userData.material || goods.material; handG.visible = true; };

  // the soft light round the product he is looking at
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { s: { value: new THREE.Vector2(.2, .2) }, a: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform vec2 s; uniform float a; void main(){ vec2 p = v * s, h = s * .5 - .022; vec2 q = abs(p) - h + .014; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .014; float line = 1. - smoothstep(.0035, .0065, abs(d)), edge = (1. - smoothstep(.006, .02, abs(d - .006))) * .55, fill = step(d, 0.) * (.07 + .2 * exp(d * 70.)); vec3 c = mix(vec3(.0, .09, .08), vec3(.16, 1., .8), max(line, step(d, 0.))); gl_FragColor = vec4(c, max(line, max(edge, fill)) * a); }' }));
  mark.visible = false; mark.renderOrder = 5; S.add(mark);

  // ---- state
  const arms = makeArms(ctx), ui = makeUI(Q.box, code => press(code));
  const basket = []; // { id, f } unpaid, in the order taken
  let inside = false, outT = 0, focus = null, levels = [], atU = 0, prefY = 1.0, prefD = 0, act = null, till = null, tillLock = false, hold = null, bite = null, toss = null, calm = 0, chew = 0, clock = 0, freshT = 0, noteT = 0, note = '', camK = 0, lit = 0, peek = 0, markA = 0, carry = 0, near = false, camFresh = true;
  const camSm = new THREE.Vector3(), atSm = new THREE.Vector3(), V = new THREE.Vector3(), W = new THREE.Vector3(), H = new THREE.Vector3(), look = new THREE.Vector3(), E = new THREE.Vector3(), T = new THREE.Vector3();
  const money = () => { const m = Q.mem.money; return Number.isFinite(m) ? m : START; };
  const bag = () => { let b = Q.mem.bag; if (!Array.isArray(b)) b = Q.mem.bag = []; if (info) for (let i = b.length - 1; i >= 0; i--) if (!info(b[i])) b.splice(i, 1); return b; };
  const usable = () => info ? bag().findIndex(id => info(id).use !== 'none') : -1;
  const say = (ar, en, s = 2.4) => Q.say(rtl(ar), en, s);
  const tell = (t, s = 3) => { note = t; noteT = s; };
  const heightOf = f => f.y - floorY;
  const foodState = () => Q.parts.food?.debug.state;
  const otherPrompt = () => !Q.now && !st.riding && Q.places.some(p => p.on && hypot(st.x - p.x, st.z - p.z) + abs(st.base + st.y - p.y) * .7 < 2.6);
  const free = () => st.mode === 'ground' && !st.riding && !(st.combat > 0 && !inside);
  const doorOf = f => f.door == null ? null : mart.fridgeDoors.find(d => d.id === f.door);

  custom.martshop = { free: true, step() { st.vx = st.vz = st.vy = 0; st.an = st.roll = 0; return P.stand; } };

  // ---- which product he is looking at: where his line of sight crosses the front of a block. A facing's y is the shelf it stands on.
  const half = f => (f.cols ?? 1) * (f.stepX ?? .12) / 2;
  function aim(f, fx, fz) {
    // looking a little past his right shoulder: what he picks out stands clear of his back, and in front of the right hand
    const dx = st.x - fz * .22 - f.x, dz = st.z + fx * .22 - f.z; if (abs(dx) > 2 || abs(dz) > 2) return null;
    const nx = sin(f.yaw), nz = cos(f.yaw), depth = dx * nx + dz * nz, into = -(fx * nx + fz * nz); if (depth < .1 || depth > 1.35 || into < .5) return null;
    const u = dx * nz - dz * nx + (fx * nz - fz * nx) / into * min(depth, .8), miss = max(0, abs(u) - half(f)); if (miss > .22) return null; // u: along the shelf from the middle of the block
    return { f, u, depth, score: miss + abs(u) * .06 + depth * .25 + (1 - into) * .3 };
  }
  function pick() {
    const fx = sin(st.yaw), fz = cos(st.yaw), all = [];
    for (const f of mart.facings) { const a = aim(f, fx, fz); if (a) all.push(a); }
    if (!all.length) { levels = []; return null; }
    all.sort((a, b) => a.score - b.score);
    // the same spot on every shelf (and, in the chest, the row behind)
    const best = all[0]; levels = [];
    for (const a of all) if (abs(wrap(a.f.yaw - best.f.yaw)) < .3 && abs(a.depth - best.depth) < .5 && !levels.some(l => abs(l.f.y - a.f.y) < .1 && abs(l.depth - a.depth) < .15)) levels.push(a);
    levels.sort((a, b) => a.f.y - b.f.y || b.depth - a.depth);
    const d0 = min(...levels.map(l => l.depth)), off = l => abs(heightOf(l.f) - prefY) + abs(l.depth - d0 - prefD) * .4;
    let got = levels[0]; for (const l of levels) if (off(l) < off(got)) got = l;
    // stay with the one he has unless another is clearly better: no flicker
    const kept = focus && all.find(a => a.f === focus); if (kept && abs(kept.f.y - got.f.y) < .1 && abs(kept.depth - got.depth) < .15 && kept.score < got.score + .05) { levels[levels.findIndex(l => abs(l.f.y - kept.f.y) < .1 && abs(l.depth - kept.depth) < .15)] = kept; got = kept; }
    atU = got.u;
    return got.f;
  }
  function cycle() {
    if (!focus || levels.length < 2) return false;
    const i = levels.findIndex(l => l.f === focus), d0 = min(...levels.map(l => l.depth)), l = levels[(i + levels.length - 1) % levels.length];
    focus = l.f; atU = l.u; prefY = heightOf(l.f); prefD = l.depth - d0; return true;
  }

  // ---- taking one, and putting the last one back
  function begin(kind, f, id) {
    const n = V.set(sin(f.yaw), 0, cos(f.yaw)), door = doorOf(f), u = kind === 'take' ? cl(atU, -half(f), half(f)) : 0, px = f.x + n.z * u, pz = f.z - n.x * u;
    const now = (st.x - px) * n.x + (st.z - pz) * n.z, swing = !!door && !door.flat, dist = swing ? .66 : max(.42, min(now, .55));
    // a little to the left of it, so that the right hand comes to it naturally
    let tx = px + n.x * dist - n.z * .2, tz = pz + n.z * dist + n.x * .2, bx = tx, bz = tz;
    if (swing) { // the door hangs on the side -r and comes out towards him
      const rx = cos(door.yaw), rz = -sin(door.yaw), hx = door.x - rx * door.w / 2, hz = door.z - rz * door.w / 2, along = (tx - hx) * rx + (tz - hz) * rz, out = (tx - hx) * sin(door.yaw) + (tz - hz) * cos(door.yaw);
      const inA = cl(along, .36, door.w + .1), outA = max(.62, out), backA = max(.92, along), backO = 1.0;
      tx = hx + rx * inA + sin(door.yaw) * outA; tz = hz + rz * inA + cos(door.yaw) * outA; bx = hx + rx * backA + sin(door.yaw) * backO; bz = hz + rz * backA + cos(door.yaw) * backO;
    }
    act = { kind, f, id, px, pz, t: 0, x: st.x, z: st.z, tx, tz, bx, bz, swing, yaw0: st.yaw, yaw: atan2(-n.x, -n.z), door, wait: 0, moved: false };
    if (door) door.want = 1;
    if (kind === 'back') showUnit(id);
    st.vx = st.vz = 0; ctx.go('martshop', .2);
  }
  function take() {
    if (basket.length >= MAX) { say('السلة اتملت يا باشا', 'The basket is full: 8 things', 2.2); tell('Pay at the till, or X to put one back'); return; }
    begin('take', focus, focus.good);
  }
  // the unit leaves the shelf / goes back to it
  function move() {
    const a = act; if (a.moved) return; a.moved = true;
    if (a.kind === 'take') { if (!mart.take(a.f.id)) { a.id = null; tell('That one has run out'); return; } basket.push({ id: a.id, f: a.f, inHand: true }); showUnit(a.id); }
    else { mart.putBack(); handG.visible = false; }
  }
  function putBack() {
    const last = basket[basket.length - 1]; if (!last || act) return false;
    const f = last.f, d = hypot(f.x - st.x, f.z - st.z), facing = (f.x - st.x) * sin(st.yaw) + (f.z - st.z) * cos(st.yaw) > d * .4;
    basket.pop();
    if (free() && d < 1.3 && facing && !till) begin('back', f, last.id); else mart.putBack();
    tell('Put back: ' + info(last.id).name, 2.2); return true;
  }
  function endAct(broken) {
    const a = act; if (!a) return; act = null; handG.visible = false; if (a.door) a.door.want = 0;
    if (a.kind === 'back' && !a.moved) mart.putBack(); // it is already out of the basket: the shelf must have it
    for (const b of basket) b.inHand = false;
    if (!broken && st.mode === 'martshop') ctx.go('ground', .2);
  }
  const returnAll = () => { endAct(); const n = basket.length; while (basket.length) { basket.pop(); mart.putBack(); } return n; };

  // ---- the till: mart.till is where the customer stands; the counter is between that spot and the cashier
  const atTill = r => hypot(st.x - mart.till.x, st.z - mart.till.z) < r;
  const counterAt = out => { const t = mart.till, c = mart.cashier; const dx = c.x - t.x, dz = c.z - t.z, l = hypot(dx, dz) || 1; return out.set(t.x + dx * .4 - dz / l * .5, t.y ?? floorY + .962, t.z + dz * .4 + dx / l * .5); };
  const spot = makeSpot(S, { x: mart.till.x, y: floorY, z: mart.till.z, r: .55, color: 0xffb45a }); // the cashier's place, in the shop's own colour
  const facingCashier = () => { const dx = mart.cashier.x - st.x, dz = mart.cashier.z - st.z; return (dx * sin(st.yaw) + dz * cos(st.yaw)) / (hypot(dx, dz) || 1) > .5; };
  const total = list => list.reduce((s, b) => s + info(b.id).price, 0);
  function startTill() {
    till = { t: 0, shown: 0, paid: 0 }; say('أهلاً بيك يا باشا، نورت', 'Welcome! Put them here', 2.2); city.parts.people?.act?.(mart.cashier.x, mart.cashier.z, 'give', 3);
  }
  function pay() {
    if (!till || till.paid || till.shown < basket.length) return;
    const sum = total(basket);
    if (money() < sum) { say('ولا يهمك، سيب اللي مش محتاجه', 'No problem: leave what you do not need (X)', 3.2); tell('You are ' + (sum - money()) + ' EGP short', 6); return; }
    Q.mem.money = money() - sum; bag().push(...basket.map(b => b.id)); Q.save(); basket.length = 0; till.paid = sum; till.t = 0; freshT = 90;
    say('شكراً يا باشا، شرفتنا', 'Thank you, come again', 2.6);
  }

  // ---- eating and drinking what he bought
  const VERB = { drink: 'Sip', eat: 'Bite' };
  function takeOut() {
    const i = usable(); if (i < 0) return false; const id = bag().splice(i, 1)[0]; Q.save();
    hold = { id, bites: 0, w: 0 }; calm = 0; showUnit(id); return true;
  }
  const storeHeld = () => { if (!hold) return; if (hold.bites === 0) { bag().unshift(hold.id); Q.save(); } hold = null; bite = null; toss = null; handG.visible = false; };
  function takeBite() { if (!hold || bite || toss || !free() || calm < .5 || hypot(st.vx, st.vz) > 3.4) return !!bite; bite = { t: 0, done: false }; return true; }
  function eaten() {
    hold.bites++; const C = ctx.mods.find(m => m.C)?.C; if (C) C.health = min(100, C.health + HEAL); chew = 1.4;
    if (hold.bites === 1) say('بالهنا والشفا', 'Enjoy it', 1.6);
  }

  // ---- keys
  const canStart = () => goods && !inside && !hold && !Q.now && free() && usable() >= 0 && hypot(st.vx, st.vz) < 2.5 && !otherPrompt() && !foodState()?.near && !foodState()?.hold && !foodState()?.buy;
  function press(code) { return key(code, true); }
  function key(code, down) {
    if (!down) return false;
    if (inside && (code === 'Space' || code === 'KeyF' || code === 'KeyJ' || code === 'KeyK' || code === 'KeyH')) return true; // shop manners
    if (!goods) return false;
    if (code === 'KeyG') {
      if (act) return true;
      if (inside) {
        if (till) { pay(); return true; }
        if (focus && free()) { take(); return true; }
        return false;
      }
      if (hold) return !otherPrompt() && !foodState()?.near && takeBite();
      return canStart() && takeOut();
    }
    if (code === 'KeyZ' && inside && !act) return cycle();
    if (code === 'KeyZ' && canStart()) { const b = bag(), i = usable(); if (b.filter(id => info(id).use !== 'none').length < 2) return false; b.push(b.splice(i, 1)[0]); Q.save(); return true; }
    if (code === 'KeyX' && inside && !Q.now && basket.length) { if (till?.paid) return false; putBack(); return true; }
    return false;
  }

  // ---- every step
  function step(dt, inp) {
    clock += dt;
    near = abs(st.x - cx) < 60 && abs(st.z - cz) < 60;
    if (!goods) { if (abs(st.x - cx) < 90 && abs(st.z - cz) < 90 || Q.mem.bag?.length) ready(); return; }
    if (fake) mart.update(dt, st);
    const was = inside; inside = near && mart.inside(st.x, st.z) && abs(st.base + st.y - floorY) < 2.5;
    noteT = max(0, noteT - dt); freshT = max(0, freshT - dt);
    if (act) {
      const a = act; a.t += dt;
      if (st.mode !== 'martshop') { // knocked down or pulled away: what left the shelf is in the basket, the rest stays put
        endAct(true); return; }
      const k = ss(0, .4, a.t), e = wrap(a.yaw - a.yaw0); st.yaw = a.yaw0 + e * k;
      // to the spot (or back from the door), in to take, back out before the door shuts
      const inK = a.swing ? ss(.46, .72, a.t) * (1 - ss(1.3, 1.75, a.t)) : 1, gx = a.bx + (a.tx - a.bx) * inK, gz = a.bz + (a.tz - a.bz) * inK; st.x = a.x + (gx - a.x) * k; st.z = a.z + (gz - a.z) * k;
      if (a.door && a.door.open < .8 && a.wait < 1.2 && a.t > .45) { a.t = .45; a.wait += dt; }
      if (a.t > 1.0) move();
      if (a.door && a.t > (a.swing ? 1.75 : 1.5)) a.door.want = 0;
      if (a.t > (a.id ? 2.1 : 1.75)) endAct();
      return;
    }
    if (inside) {
      // he walks here: no running, jumping, swinging, fighting or horse
      keys.shift = false; st.runT = 0; if (inp) inp.run = false;
      const v = hypot(st.vx, st.vz); if (v > 2.1) { st.vx *= 2.1 / v; st.vz *= 2.1 / v; }
      if (st.riding) ctx.summon();
      else if (['fight', 'swing', 'zip', 'yank', 'crouch', 'ride'].includes(st.mode)) { st.y = 0; st.vy = 0; st.an = st.roll = 0; ctx.go('ground', .15); }
      if (hold) storeHeld();
    }
    // out without paying: everything goes back, politely
    if (!inside && basket.length) { outT += dt; if (outT > .35) { const n = returnAll(); till = null; say('ولا يهمك، رجّعناهم مكانهم', (n > 1 ? n + ' things' : 'It') + ' went back on the shelf', 3); } } else outT = 0;
    // the till
    if (!atTill(1.6)) tillLock = false;
    if (till) {
      till.t += dt;
      if (DOWN.includes(st.mode)) { till = null; tillLock = false; } // knocked down: the till starts again when he is back on his feet
      else if (!inside || (!till.paid && (!atTill(1.4) || !basket.length))) till = null;
      else if (till.paid) { if (till.t > 3.5) till = null; }
      else { const n = min(basket.length, Math.floor((till.t - .5) / .55) + 1); till.shown = max(0, n); if (till.shown === basket.length) till.t = .5 + .55 * basket.length; }
    } else { const here = inside && near && free() && !Q.now && spot.step(dt, st, true, .3);
      if (here && !basket.length) say('نقّي اللي يعجبك وتعالى هنا', 'Pick something first, then come and stand here', 2.4);
      if (basket.length && !tillLock && (here || inside && free() && atTill(.7) && hypot(st.vx, st.vz) < 1.2 && facingCashier())) { st.yaw = atan2(mart.cashier.x - st.x, mart.cashier.z - st.z); spot.disarm(); startTill(); tillLock = true; } }
    // what he looks at
    focus = inside && !till && free() && hypot(st.vx, st.vz) < 1.7 ? pick() : null;
    // eating
    if (hold) {
      if (st.mode === 'out' || DOWN.includes(st.mode)) { if (hold.bites) { hold = null; bite = toss = null; handG.visible = false; } else storeHeld(); }
      else if (!free() || hypot(st.vx, st.vz) > 3.6) { calm = 0; bite = null; if (toss) { hold = null; toss = null; handG.visible = false; } }
      else calm += dt;
    }
    if (bite) { bite.t += dt; if (!bite.done && bite.t > .85) { bite.done = true; eaten(); } if (bite.t > 1.65) { bite = null; if (hold.bites >= BITES) toss = { t: 0 }; } }
    if (toss) { toss.t += dt; if (toss.t > .9) { toss = null; hold = null; handG.visible = false; } }
  }

  // ---- arms, what he carries, the counter
  const counter = new THREE.Group(); counter.userData.slots = []; let counterLoad = null;
  const hide = () => { for (const o of [basketG, bagG, handG]) if (o) o.visible = false; counter.visible = false; mark.visible = false; };
  function dress(dt, snap) {
    const down = DOWN.includes(st.mode) || st.riding || !actor.visible;
    const onCounter = till && !till.paid ? till.shown : 0;
    const carrying = basket.filter(b => !b.inHand).length > 0 || (act && act.kind === 'take') || (inside && basket.length > 0);
    const haveBag = !carrying && (freshT > 0 && bag().length > 0 || usable() >= 0) && !inside || (!!till?.paid);
    carry = snap ? +carrying : carry + (+carrying - carry) * (1 - exp(-dt * 7));
    const bagOn = !!haveBag && !down && (st.mode === 'ground' || st.mode === 'martshop');
    arms.R.w = 0; arms.o.bend = arms.o.lean = arms.o.np = 0; arms.L.w = 0;
    const parked = st.mode === 'cafeuse'; // both hands for the coffee: the basket stands on the floor beside him
    if (!down && !parked && carry > .02) { arms.L.w = carry; arms.L.p.set(.36, 1.09, .27); arms.L.ey = -2.4; arms.L.c = .8; }
    else if (bagOn) { arms.L.w = 1; arms.L.p.set(.31, .83, .05); arms.L.ey = -.2; arms.L.c = .95; }
    if (act) reach();
    else if (hold) holdPose();
    else if (till && !till.paid && till.shown && till.t < .5 + .55 * basket.length) { arms.R.w = .9; arms.R.p.set(-.12, 1.0, .45); arms.R.c = .4; }
    if (chew > 0) { chew -= dt; arms.o.np += .035 * sin(clock * 17) * min(1, chew); }
    arms.pose();
    // the basket hangs on his forearm
    basketG.visible = !down && carry > .5;
    if (basketG.visible) {
      hero.bone['lowerarm01.L'].getWorldPosition(E); hero.bone['wrist.L'].getWorldPosition(W); basketG.position.lerpVectors(E, W, .55); basketG.position.y += .035; basketG.rotation.set(.02 * sin(st.ph * PI * 4) * cl(hypot(st.vx, st.vz)), st.yaw + .08, 0);
      if (parked) { basketG.position.set(st.x + cos(st.yaw) * .5, floorY + .27, st.z - sin(st.yaw) * .5); basketG.rotation.set(0, st.yaw + .4, 0); }
      load.set(basket.filter(b => !b.inHand).slice(0, basket.length - onCounter).map(b => b.id));
    }
    bagG.visible = bagOn && !carrying;
    if (bagG.visible) { arms.grip('L', bagG.position); bagG.rotation.set(0, st.yaw, 0); bagLoad.set(bag().slice(-8)); }
    // on the counter, one by one
    counter.visible = !!onCounter;
    if (onCounter) {
      if (!counterLoad) { S.add(counter); counterLoad = makeLoad(counter, goods, info, 9); }
      counterAt(counter.position); counter.rotation.y = atan2(mart.cashier.x - mart.till.x, mart.cashier.z - mart.till.z);
      if (counter.userData.slots.length !== MAX) counter.userData.slots = Array.from({ length: MAX }, (_, i) => [(i % 4 - 1.5) * .15, 0, i < 4 ? .06 : -.09]);
      counterLoad.set(basket.slice(basket.length - onCounter).map(b => b.id));
    }
    place();
  }
  function reach() {
    const a = act, f = a.f, it = info(a.id || f.good), h = heightOf(f), t = a.kind === 'back' ? max(0, 2.05 - a.t) : a.t;
    arms.toLocal(W.set(a.px, f.y + min(it.h * .6, .2), a.pz), T); T.x = cl(T.x, -.42, .18); T.z = cl(T.z - .02, .2, .66); T.y = cl(T.y, .3, 1.85);
    if (a.door?.flat) T.y += (max(T.y, 1.02) - T.y) * (1 - ss(.7, .98, a.t)); // over the rim of the chest, then down into it
    const flat = !!a.door?.flat, low = flat ? 0 : cl((1.0 - h) / .65), out = ss(.4, .95, a.t), over = ss(1.1, 1.6, t), rest = 1 - ss(1.68, 2.0, a.t);
    // from the shelf, up over the rim, down into the basket
    H.set(.3, 1.24, .3); if (a.kind === 'take') T.lerp(H, over); else T.lerp(H, ss(1.1, 1.6, t));
    arms.R.w = out * rest; arms.R.p.copy(T); arms.R.ey = -1.2; arms.R.c = a.t > .92 ? .55 : .18;
    arms.o.bend = low * out * (1 - ss(1.05, 1.5, a.t)); arms.o.lean = (flat ? .5 * (1 - ss(1.05, 1.5, a.t)) : .1 * (1 - over) + (h > 1.5 ? -.08 * (1 - over) : 0)) * out;
    arms.L.p.y -= (.34 * arms.o.bend + (flat ? .06 * out : 0)); arms.L.p.z += .1 * arms.o.bend + (flat ? .05 * out : 0);
    if (a.kind === 'take') for (const b of basket) if (b.inHand && a.t > 1.62) b.inHand = false;
  }
  function holdPose() {
    const it = info(hold.id), drink = it.use === 'drink', h = it.h, walk = cl(hypot(st.vx, st.vz) / 2);
    hold.w = min(1, hold.w + .06); const on = free() && hypot(st.vx, st.vz) < 3.6 ? hold.w : 0;
    arms.R.w = on; arms.R.ey = -1.3; arms.R.c = cl(.9 - max(it.w, it.d) * 3, .25, .8); arms.R.p.set(-.2, 1.16 + .012 * sin(st.ph * PI * 4) * walk, .32);
    if (bite) {
      const t = bite.t, k = ss(0, .55, t) * (1 - ss(1.15, 1.65, t)), tip = drink ? 1.55 : .5;
      hero.bone.head.getWorldPosition(H); arms.toLocal(H, T); T.y -= .045; T.z += .125; T.x -= .01;
      T.y -= .55 * h * cos(tip); T.z += .55 * h * sin(tip);
      arms.R.p.lerp(T, k); arms.R.ey = -1.3 - 1.7 * k; arms.o.np += (drink ? -.16 : .12) * ss(.3, .65, t) * (1 - ss(1.1, 1.5, t));
    }
    if (toss) { const sw = ss(0, .4, toss.t); arms.R.p.set(-.2 - .25 * sw, 1.16 - .4 * sw, .32 - .15 * sw); arms.R.w = on * (1 - ss(.55, .9, toss.t)); }
  }
  // the unit in his right hand
  function place() {
    const id = act ? act.id : hold?.id; if (!id || !actor.visible) return;
    if (act) { if (!(act.kind === 'take' ? act.moved && act.t < 1.66 : act.t > .3 && !act.moved)) { handG.visible = false; return; } }
    else if (!free()) { handG.visible = false; return; }
    const it = info(id); arms.grip('R', W); handG.visible = true;
    const tilt = bite ? -(it.use === 'drink' ? 1.55 : .5) * ss(.3, .65, bite.t) * (1 - ss(1.1, 1.5, bite.t)) : 0;
    handG.rotation.set(tilt, st.yaw, 0, 'YXZ');
    handG.position.set(0, -it.h * .45, 0).applyEuler(handG.rotation).add(W);
    handG.scale.setScalar(toss ? max(.01, 1 - ss(.4, .85, toss.t)) : 1);
    if (hold?.bites && it.use === 'eat') handG.scale.multiplyScalar(1 - hold.bites * .09);
  }

  // ---- the camera indoors: closer, higher, over the shoulder, always inside the room
  const roomy = (x, z) => mart.inside(x + .2, z) && mart.inside(x - .2, z) && mart.inside(x, z + .2) && mart.inside(x, z - .2);
  function camera(dt, snap) {
    const want = inside ? 1 : 0; camK = snap ? want : camK + (want - camK) * (1 - exp(-dt * (want ? 4 : 3.2)));
    if (camK < .004) { camK = 0; camFresh = true; return; }
    const y0 = floorY, ox = sin(view.yaw), oz = cos(view.yaw), rx = cos(view.yaw), rz = -sin(view.yaw), back = cl(view.dist * .42, 1.2, 2.3);
    peek += ((focus || act || till ? 1 : 0) - peek) * (snap ? 1 : 1 - exp(-dt * 3.5)); const side = .45 + .95 * peek; // further out while he has something in view, so that his back does not hide it
    if (inside || camFresh) {
      const hx = st.x, hz = st.z; let reachK = 0; const tx = ox * back + rx * side, tz = oz * back + rz * side;
      for (let i = 1; i <= 16; i++) { if (roomy(hx + tx * i / 16, hz + tz * i / 16)) reachK = i / 16; else break; }
      const ty = y0 + 2.32 + cl(view.pitch - .17, -.15, .6);
      reachK = min(reachK, max(.1, city.ray(hx, y0 + 1.75, hz, hx + tx, ty, hz + tz) - .06));
      const close = 1 - ss(.35, .85, reachK);
      V.set(hx + tx * reachK, ty + (y0 + 2.85 - ty) * close, hz + tz * reachK);
      // look past him, a little towards what he has picked out
      W.set(hx - ox * (1.0 - .7 * close) + rx * .28, y0 + 1.22 - .25 * close, hz - oz * (1.0 - .7 * close) + rz * .28);
      const f = act?.f || focus; if (f) W.lerp(H.set(f.x, f.y + .08, f.z), .6); else if (till) W.lerp(counterAt(H), .5);
      if (snap || camFresh) { camSm.copy(V); atSm.copy(W); camFresh = false; } else { camSm.lerp(V, 1 - exp(-dt * 9)); atSm.lerp(W, 1 - exp(-dt * 6)); }
    }
    actor.visible = true; cam.getWorldDirection(look).multiplyScalar(2).add(cam.position); cam.position.lerp(camSm, camK); look.lerp(atSm, camK); cam.lookAt(look); cam.updateMatrixWorld();
  }
  function lights() { // the store lights itself (mart.update); the stand-in leaves it to us
    if (!fake || !city.hemi) return; const want = camK * mart.light; if (want !== lit) { city.hemi.intensity += want - lit; lit = want; }
  }

  function marker(dt, snap) {
    const f = focus && !act ? focus : null; markA = f ? (snap ? 1 : min(1, markA + dt * 7)) : 0; mark.visible = markA > 0; if (!f) return;
    const it = info(f.good); if (!it) return; const tall = it.h * (f.rows ?? 1), w = half(f) * 2 + .05, h = tall + .05, door = doorOf(f), n = door?.flat ? .004 : door ? .03 : .012;
    mark.position.set(f.x + sin(f.yaw) * n, f.y + tall / 2, f.z + cos(f.yaw) * n); mark.rotation.y = f.yaw; mark.scale.set(w, h, 1); mark.material.uniforms.s.value.set(w, h); mark.material.uniforms.a.value = markA * (.85 + .15 * sin(clock * 4));
  }

  function hud() {
    if (TEST) return;
    const shopping = inside && !Q.now;
    const it = focus && info(focus.good);
    ui.card(it && !act ? { ar: it.ar, name: it.name, price: it.price, verb: 'Take', can: basket.length < MAX, level: levels.length - levels.findIndex(l => l.f === focus), levels: levels.length, note: noteT > 0 ? note : basket.length >= MAX ? 'Basket full (8). X puts the last back' : basket.length ? basket.length + ' in the basket · X puts the last back' : '' } : null);
    if (till) {
      const items = till.paid ? bag().slice(-till.n) : basket.slice(0, till.shown).map(b => b.id); if (!till.paid) till.n = basket.length;
      const list = items.map(id => info(id)), sum = till.paid || list.reduce((s, i) => s + i.price, 0), ok = till.shown >= basket.length;
      ui.receipt({ items: list, total: sum, ready: !till.paid && ok, note: till.paid ? 'Paid · اتدفع. Thank you!' : noteT > 0 ? note : ok ? 'Walk away to keep shopping' : '' });
    } else ui.receipt(null);
    ui.purse(shopping || freshT > 82 ? { money: money(), line: basket.length ? 'Basket ' + basket.length + '/' + MAX : bag().length ? 'Bag ' + bag().length : '' } : null);
    let e = '';
    if (hold && !bite && !toss && calm > .7 && !Q.now) e = VERB[info(hold.id).use] + ' ' + info(hold.id).name + ' (' + (BITES - hold.bites) + ' left)';
    else if (canStart()) e = 'Open ' + info(bag()[usable()]).name + (bag().length > 1 ? ' (' + bag().length + ' in the bag · Z another)' : '');
    ui.eat(e);
  }

  const api = {
    step, key,
    draw(dt, snap) {
      if (!goods) return; spot.draw(dt || 0, st, near && !till, inside && basket.length ? 1 : 0);
      if (!near && !hold && !basket.length && camK === 0 && !(bag().length && (usable() >= 0 || freshT > 0))) { hide(); if (lit) lights(); hud(); return; }
      dress(dt || 0, snap); marker(dt || 0, snap); camera(dt || 0, snap); lights(); hud();
    },
    reset() { if (goods) { returnAll(); storeHeld(); hide(); } till = null; focus = null; tillLock = false; hold = bite = toss = null; camK = 0; lights(); noteT = freshT = 0; carry = 0; arms.clear(); ui.card(null); ui.receipt(null); ui.purse(null); ui.eat(''); },
    blur() { }
  };
  api.debug = { mart, ready, get state() { return { inside, mode: st.mode, focus: focus && focus.good, level: focus && +heightOf(focus).toFixed(2), basket: basket.map(b => b.id), bag: bag().slice(), money: money(), act: act && act.kind + ' ' + act.t.toFixed(2), till: till && { shown: till.shown, paid: till.paid }, hold: hold && hold.id + ' ' + hold.bites, health: Math.round(ctx.mods.find(m => m.C)?.C.health ?? 0), camK: +camK.toFixed(2), x: +st.x.toFixed(2), z: +st.z.toFixed(2), yaw: +st.yaw.toFixed(2), cam: cam.position.toArray().map(v => +v.toFixed(1)), lit: +lit.toFixed(2), hemi: +city.hemi?.intensity.toFixed(2) }; } };
  return api;
}
