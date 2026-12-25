// The shift itself: the stops, who waits, who gets in and where he wants to get down, the fares passed forward and the change,
// the police on the road, the day's money at the end, and afterwards a ride from any waiting microbus.
import * as THREE from 'three';
import { toWorld, toLocal, BODY } from './drive.js';
import { makeRiders } from './riders.js';
import { makeSpot } from '../quests/spot.js';
import { makeGuide } from './guide.js';
import { route as wayTo } from './nav.js';
import { STOPS, kerb } from './stops.js';
export { STOPS, kerb };
const T = `../../${globalThis.KH_TOWN}`;
const { ROADS } = await import(`${T}/plan.js`);
const { parked } = await import(`${T}/cars-net.js`);
const { abs, min, max, hypot, floor, random, PI, sin, cos, sign } = Math;

const FARES = [5, 7, 9, 11, 14], KARTA = 15;
const SEATS = []; for (const z of [-.28, -1.02, -1.74]) for (const x of [-.5, .02, .5]) SEATS.push([x, z]);
const pick = a => a[floor(random() * a.length)];
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);

export function makeRoute({ ctx, city, S, p, van, ui, Qs, home }) {
  const riders = makeRiders(S, city);
  const spot = makeSpot(S, { x: 0, y: 0, z: 0, r: 1.3, color: 0xffc24a }); spot.mesh.visible = false;
  let on = false, next = 0, waiting = [], aboard = [], leaving = [], door = 0, dwell = 0, t = 0, book = null, asked = null, queue = [], police = null, stoppedHere = false, called = false, shouted = -1, nag = 0, travel = false;
  // each stop wants about 14 m of kerb with nothing standing on it: the nearest such stretch to where it is wanted
  const solidAt = (q, r) => { const o = city.solve(q.x, q.z, r, floorY(q) + .15, floorY(q) + 1.8); return hypot(o.x - q.x, o.z - q.z) > .05; }, floorY = q => city.floor(q.x, q.z, 1);
  // the kerb lane itself is what matters: nothing standing in it, no car left there, no cart half on it
  const parkedAt = (q, road) => (parked || []).some(v => { const da = road.axis === 'z' ? abs(v.z - q.z) : abs(v.x - q.x), dl = road.axis === 'z' ? abs(v.x - q.x) : abs(v.z - q.z); return da < (v.hz || 2.3) + .6 && dl < 2.2; });
  const clear = stop => { for (let d = -20; d <= 8; d += 1) { const s = stop.s + d * stop.dir, k = kerb({ ...stop, s }); if (parkedAt(k, k.road) || solidAt(k, .9) || solidAt(kerb({ ...stop, s }, 1.1), .3)) return false; } return true; };
  let placed = false;
  function place() {
    if (placed) return; placed = true;
    for (const stop of STOPS) { const s0 = stop.s0 ??= stop.s; stop.found = false; for (let k = 0; k <= 60; k++) { const s = s0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 2; if (clear({ ...stop, s })) { stop.s = s; stop.found = true; break; } } }
  }
  const guide = makeGuide(ctx, p);
  const fareOf = i => FARES[min(FARES.length - 1, i)];
  // a banknote on its way forward
  const note = new THREE.Mesh(new THREE.BoxGeometry(.15, .006, .075), new THREE.MeshStandardMaterial({ color: 0x9fb6a0, emissive: 0x223322, roughness: .8 }));
  note.name = 'shift-cab'; note.visible = false; van.body.add(note);
  let flight = null;
  const cones = new THREE.Group(); cones.visible = false; S.add(cones);
  { const g = new THREE.ConeGeometry(.16, .55, 12).translate(0, .27, 0), m = new THREE.MeshStandardMaterial({ color: 0xe85d0c, roughness: .6 }), w = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: .5 }); for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(g, m); c.castShadow = true; c.add(new THREE.Mesh(new THREE.CylinderGeometry(.068, .09, .08, 12).translate(0, .3, 0), w)); cones.add(c); } }

  const floorAt = (x, z) => city.floor(x, z, 1);
  function standAt(stop, i) {                                           // a clear place on the pavement to wait
    const k = kerb(stop), along = [0, -1.1, 1.2, -2.2, 2.3, -3.2][i % 6];
    for (const out of [2, 1.7, 2.6, 1.3, 3.2]) { const q = kerb({ ...stop, s: stop.s + along }, out), o = city.solve(q.x, q.z, .3, 0, 2); if (hypot(o.x - q.x, o.z - q.z) < .05) return { x: q.x, z: q.z, face: Math.atan2(k.x - q.x, k.z - q.z) }; }
    const q = kerb({ ...stop, s: stop.s + along }, 1.5); return { x: q.x, z: q.z, face: Math.atan2(k.x - q.x, k.z - q.z) };
  }
  function populate(i) {
    const stop = STOPS[i]; if (!stop) return;
    for (let j = 0; j < stop.board; j++) { const w = standAt(stop, j), a = riders.add(w.x, floorAt(w.x, w.z), w.z, w.face); riders.play(a, 'wave'); waiting.push({ a, stop: i, to: i + 1 + floor(random() * (STOPS.length - i - 1)), seat: -1, going: false }); }
  }
  function target() {
    const s = STOPS[next]; if (!s) return;
    const k = kerb(s), y = floorAt(k.x, k.z); spot.mesh.position.set(k.x, y + .05, k.z); spot.disarm(); Qs()?.target?.({ x: k.x, y, z: k.z });
  }
  function start(first) {
    if (!riders) return;
    place(); on = true; next = 0; t = 0; dwell = 0; door = 0; asked = null; queue = []; stoppedHere = false; called = false; shouted = -1; flight = null;
    book = { fares: 0, tips: 0, fines: 0, lost: 0, comfort: 100, right: 0, wrong: 0, carried: 0, par: 0 };
    // a fair time: the length of the way by the streets at a town pace, and twenty seconds at each stop
    let at = { x: p.x, z: p.z, yaw: p.yaw }; for (const s of STOPS) { const w = wayTo(at.x, at.z, at.yaw, s); if (w) for (let i = 1; i < w.pts.length; i++) book.par += hypot(w.pts[i].x - w.pts[i - 1].x, w.pts[i].z - w.pts[i - 1].z) / 6.5; book.par += 20; at = kerb(s); }
    // two who have been waiting by the van climb in at once
    for (let j = 0; j < 2; j++) { const [x, z] = toWorld(p, -BODY.hx - .9 - j * .5, .2 - j * 1.1), a = riders.add(x, floorAt(x, z), z, p.yaw + PI / 2); waiting.push({ a, stop: -1, to: j, seat: -1, going: true }); }
    populate(0); police = { x: 100, z: 43 + 2.7, done: false, held: 0, cop: null }; target();
  }
  function stop() {
    guide.hide(); on = false; travel = false; for (const w of [...waiting, ...aboard, ...leaving]) riders.drop(w.a); waiting = []; aboard = []; leaving = []; asked = null; queue = []; flight = null; note.visible = false; door = 0; 
    if (police?.cop) riders.drop(police.cop); police = null; cones.visible = false; spot.mesh.visible = false; ui.change(''); Qs()?.target?.(null);
  }

  // ---- money
  function payUp(w) { const fare = fareOf(w.to - max(0, w.stop)), paid = fare < 10 ? pick([10, 10, 20]) : 20; queue.push({ w, fare, paid, back: paid - fare, t: 0 }); }
  function nextFare(dt) {
    if (asked) { asked.t -= dt; if (asked.t <= 0) settle(null); return; }
    if (flight || !queue.length) return;
    const f = queue[0]; if (!aboard.includes(f.w)) { queue.shift(); return; }
    if ((f.t += dt) < 1.6) return; queue.shift();
    const [x, z] = SEATS[f.w.seat], path = [[x, 1.3, z]]; for (let zz = z + .75; zz < .4; zz += .75) path.push([x * .4, 1.36, zz]); path.push([.02, 1.42, 1.05]);
    flight = { f, path, u: 0 }; note.visible = true; if (f.paid > 0) ui.say(f.back ? `ورا ${AR(f.paid)}، الباقي ${AR(f.back)}` : 'الأجرة مظبوطة', f.back ? `Pass it forward: ${f.paid} for a ${f.fare} fare` : 'Exact fare, passed forward', 2.6);
  }
  function fly(dt) {
    if (!flight) return; const { path, f } = flight; flight.u += dt * 2.2; const i = floor(flight.u), k = flight.u - i;
    if (i >= path.length - 1) { flight = null; note.visible = false; book.fares += f.fare; if (f.back > 0) { const opts = [f.back, f.back > 3 ? f.back - 3 : f.back + 2, f.back + 5].sort(() => random() - .5); asked = { ...f, opts, t: 9 }; showChange(); } return; }
    const a = path[i], b = path[i + 1]; note.position.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + sin(k * PI) * .08, a[2] + (b[2] - a[2]) * k); note.rotation.y = flight.u * 2;
  }
  const showChange = () => ui.change(`<b>الباقي · Change for ${asked.paid} − ${asked.fare}</b>${asked.opts.map((v, i) => `<kbd>${i + 1}</kbd> ${v} `).join('')}`);
  function settle(i) {
    const c = asked; if (!c) return; asked = null; ui.change('');
    if (i === null) { book.wrong++; ui.say('فين الباقي يا اسطى؟', 'Where is my change, driver?', 2.4); return; }
    const given = c.opts[i];
    if (given === c.back) { book.right++; if (random() < .4) { const tip = pick([1, 2, 3]); book.tips += tip; ui.say('خلي الباقي، تسلم إيدك', `Keep ${tip}, bless your hands`, 2.4); } else ui.say('تمام يا اسطى', 'All correct, driver', 1.6); }
    else if (given < c.back) { book.wrong++; book.fares += c.back - given; book.comfort -= 6; ui.say('الباقي ناقص يا اسطى!', 'You short-changed me!', 2.6); }
    else { book.wrong++; book.lost += given - c.back; ui.say('ربنا يزيدك يا اسطى', `He is not complaining: you gave ${given - c.back} too much`, 2.6); }
  }

  // ---- the stop
  const seatFree = () => { for (let i = 0; i < SEATS.length; i++) if (![...aboard, ...waiting].some(w => w.seat === i)) return i; return -1; };
  function alight(w) {
    aboard.splice(aboard.indexOf(w), 1); const [x, z] = toWorld(p, -BODY.hx - .55, .2), a = w.a; a.x = x; a.z = z; a.y = floorAt(x, z); a.blob = .9;
    const k = kerb(STOPS[next]), d = standAt(STOPS[next], leaving.length + 2); leaving.push({ a, x: d.x + (random() - .5) * 3, z: d.z + (random() - .5) * 3, t: 0, k }); riders.play(a, 'walkS');
  }
  function atStop(dt, slow) {
    const s = STOPS[next]; if (!s) return;
    const k = kerb(s), d = hypot(p.x - k.x, p.z - k.z), [lx] = toLocal(p, k.x, k.z);
    const getOff = aboard.filter(w => w.to === next);
    if (d < 55 && getOff.length && shouted !== next) { shouted = next; ui.say(pick(['على جنب يا اسطى', 'أيوه هنا يا اسطى', `${s.ar} يا اسطى`]), `Pull over, ${s.en}, driver!`, 2.6); }
    const here = d < 5.5 && slow;
    if (!here) { if (stoppedHere && d > 11) advance(); else if (slow && d < 12 && abs(lx) > 3.5 && (nag -= dt) <= 0) { nag = 6; ui.say('قرّب من الرصيف يا اسطى', 'Closer to the kerb, driver', 2); } return; }
    if (!stoppedHere) { stoppedHere = true; dwell = 0; if (abs(lx) < 2.2 && d < 3.5) book.comfort = min(100, book.comfort + 3); ui.say(`${s.ar}!`, waiting.some(w => w.stop === next) ? `${s.en}. F calls out for more` : s.en, 2.4); }
    dwell += dt;
    if (getOff.length && dwell > .7) { alight(getOff[0]); dwell = .2; return; }
    for (const w of waiting) if (w.stop === next && !w.going && dwell > .5) w.going = true;
    if (!getOff.length && !waiting.some(w => w.stop === next || w.stop === -1) && dwell > 1.6) advance();
  }
  function advance() {
    // anybody left on the pavement gives up on him; anybody carried past his stop grumbles down the road
    for (const w of [...waiting]) if (w.stop === next) { waiting.splice(waiting.indexOf(w), 1); riders.drop(w.a); }
    for (const w of [...aboard]) if (w.to === next) { w.to = min(STOPS.length - 1, next + 1); book.comfort -= 10; ui.say('عدّيت محطتي يا اسطى!', 'You drove past my stop!', 2.4); if (next === STOPS.length - 1) { aboard.splice(aboard.indexOf(w), 1); riders.drop(w.a); } }
    next++; stoppedHere = false; called = false;
    if (next >= STOPS.length) return finish();
    populate(next); target(); ui.say(`على ${STOPS[next].ar}`, `Next stop: ${STOPS[next].en}`, 2.4);
  }
  function callOut() {
    const s = STOPS[next]; if (!s || called || !s.board || hypot(p.x - kerb(s).x, p.z - kerb(s).z) > 16 || aboard.length + waiting.length >= SEATS.length) return false;
    called = true; const d = STOPS[min(STOPS.length - 1, next + 1)]; ui.say(`${d.ar} ${d.ar}! نفر واحد`, `${d.en}! Room for one more`, 2.2);
    const w = standAt(s, 4), a = riders.add(w.x, floorAt(w.x, w.z), w.z, w.face); waiting.push({ a, stop: next, to: next + 1 + floor(random() * (STOPS.length - next - 1)), seat: -1, going: true }); return true;
  }
  function people(dt) {
    const slow = abs(p.vf) < 1;
    let opening = false;
    for (const w of [...waiting]) {
      const a = w.a;
      // a van up on the pavement: they jump back
      if (abs(p.vf) > 1) { const [ax, az] = toLocal(p, a.x, a.z); if (abs(ax) < BODY.hx + .5 && abs(az) < BODY.hz + 1.4) { const [nx, nz] = toWorld(p, (sign(ax) || -1) * (BODY.hx + .9), az); a.x += (nx - a.x) * min(1, dt * 7); a.z += (nz - a.z) * min(1, dt * 7); } }
      if (!w.going) { riders.play(a, 'wave'); continue; }
      if (!slow) { riders.play(a, 'wave'); if (w.stop === -1 && hypot(p.x - a.x, p.z - a.z) > 14) { waiting.splice(waiting.indexOf(w), 1); riders.drop(a); } continue; }
      const [x, z] = toWorld(p, -BODY.hx - .5, .2); opening = true;
      // round the van, not through it
      const [lx, lz] = toLocal(p, a.x, a.z); let gx = x, gz = z;
      if (lx > -BODY.hx) { const back = toWorld(p, lx > 0 ? BODY.hx + .5 : -BODY.hx - .6, lz > -BODY.hz - .4 ? -BODY.hz - .7 : lz); if (lz <= -BODY.hz - .4) [gx, gz] = toWorld(p, -BODY.hx - .7, -BODY.hz - .7); else [gx, gz] = back; }
      a.y = floorAt(a.x, a.z);
      if (riders.walk(a, gx, gz, dt, 2.4) && gx === x && gz === z) { w.seat = seatFree(); waiting.splice(waiting.indexOf(w), 1); if (w.seat < 0) { riders.drop(a); continue; } if (w.stop === -1) w.stop = 0, w.to = 1 + floor(random() * (STOPS.length - 1)); aboard.push(w); riders.play(a, 'sit'); a.blob = .01; book.carried++; payUp(w); }
    }
    for (const w of aboard) { const [x, z] = SEATS[w.seat], [wx, wz] = toWorld(p, x, z); w.a.x = wx; w.a.z = wz; w.a.y = p.y + .42; w.a.yaw = p.yaw; }
    for (const l of [...leaving]) { l.t += dt; l.a.y = floorAt(l.a.x, l.a.z); if (riders.walk(l.a, l.x, l.z, dt, 1.5)) riders.play(l.a, 'idle'); if (l.t > 7) { leaving.splice(leaving.indexOf(l), 1); riders.drop(l.a); } }
    if (leaving.some(l => l.t < 1.2)) opening = true;
    door += ((opening ? 1 : 0) - door) * min(1, dt * 5);
  }
  // ---- the police
  function checkpoint(dt) {
    const c = police; if (!c) return; const d = hypot(p.x - c.x, p.z - c.z);
    if (!c.cop && d < 85 && !c.done) { c.cop = riders.add(c.x + 2.6, floorAt(c.x + 2.6, c.z + .9), c.z + .9, PI / 2 * -1, 'man_shirt', st => { st.set([.86, .86, .84], 0); st.set([.03, .03, .035], 4); }); riders.play(c.cop, 'point'); [[-3, .4], [-1.5, 1], [2, .7]].forEach(([dx, dz], i) => cones.children[i].position.set(c.x + dx, floorAt(c.x + dx, c.z + dz), c.z + dz)); cones.visible = true; }
    if (c.done) { if (d > 90 && c.cop) { riders.drop(c.cop); c.cop = null; cones.visible = false; } return; }
    if (d < 30 && !c.warned) { c.warned = true; ui.say('على جنبك يا اسطى، الرخص!', 'Police: pull over, your licence!', 3); }
    if (d < 7 && abs(p.vf) < 1) { c.held += dt; if (!c.shown) { c.shown = true; ui.change('<b>كمين · Checkpoint</b><kbd>1</kbd> Show the licence <kbd>2</kbd> Joke with him'); } if (c.held > 8) answer(0); }
    else if (c.warned && d > 16 && !c.shown && (p.x - c.x) * p.vx + (p.z - c.z) * p.vz > 0) { c.done = true; book.fines += 30; globalThis.KH_REP?.add(globalThis.KH_REP?.zone?.(p.x, p.z) ?? 'downtown', -5, 'Drove past the police', 'عديت على الكمين'); ui.say('خدنا النمرة يا اسطى!', 'We have your plate: 30 pound fine', 3); }
    else if (c.shown && d > 14) { c.done = true; ui.change(''); }
  }
  function answer(i) {
    const c = police; c.done = true; ui.change('');
    if (i === 0) ui.say('تمام، اتفضل', 'All in order, off you go', 2.2);
    else if (random() < .5) { ui.say('دمك خفيف، امشي', 'Very funny. Get going', 2.2); book.tips += 2; } else { ui.say('هزارك تقيل، عشرين جنيه', 'Not funny: 20 pound fine', 2.6); book.fines += 20; }
  }
  function finish() {
    guide.hide(); on = false; asked = null; queue = []; flight = null; note.visible = false; door = 0; ui.change(''); const late = max(0, t - book.par), gross = book.fares + book.tips, net = max(0, gross - book.fines - book.lost - KARTA), comfort = max(0, Math.round(book.comfort));
    const stars = max(1, Math.round(5 - late / 60 - (100 - comfort) / 25 - book.wrong * .5));
    const Q = Qs(); if (Q) { Q.mem.money = (Q.mem.money || 0) + net; Q.mem.shiftDone = true; Q.save?.(); }
    globalThis.KH_REP?.add(globalThis.KH_REP?.zone?.(p.x, p.z) ?? 'downtown', stars * 2 - 2, 'Finished a shift', 'خلصت وردية');
    ui.board(`<b>${'★'.repeat(stars)}${'☆'.repeat(5 - stars)} الوردية خلصت · Shift done</b><span>Fares ${book.fares} · Tips ${book.tips} · Fines ${book.fines} · Change lost ${book.lost}</span><span>The boss takes his karta: ${KARTA}</span><span>Comfort ${comfort} · Right change ${book.right}/${book.right + book.wrong} · Time ${floor(t / 60)}:${String(floor(t % 60)).padStart(2, '0')}</span><em>+${net} ج.م</em><small>The van is yours: drive on, or G to get out, then J to ride back</small>`, 14);
    ui.say(stars > 3 ? 'الله ينور يا اسطى!' : 'يلا، بكرة أحسن', stars > 3 ? 'Well driven, driver!' : 'Better luck tomorrow', 3);
    spot.mesh.visible = false; Q?.target?.(null); if (police?.cop) riders.drop(police.cop); police = null; cones.visible = false;
  }

  // ---- a ride as a passenger
  const fade = document.createElement('div'); fade.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .35s;z-index:5'; document.body.append(fade);
  const nearVan = () => { const st = ctx.st; if (hypot(p.x - st.x, p.z - st.z) < 4) return true; return (globalThis.KH_MAW2AF?.sim?.vans || []).some(v => (v.mode === 'loading' || v.mode === 'wait') && hypot(v.x - st.x, v.z - st.z) < 3.6); };
  const canRide = () => !on && riders && Qs()?.mem.shiftDone && !Qs()?.now && !ctx.st.riding && ctx.st.mode === 'ground' && nearVan();
  function ride(i) {
    travel = false; ui.change(''); const Q = Qs(), stopI = STOPS[i]; if (!stopI) return;
    fade.style.opacity = 1;
    setTimeout(() => { const w = standAt(stopI, 0), st = ctx.st; city.show(w.x, w.z); st.x = w.x; st.z = w.z; st.base = floorAt(w.x, w.z); st.y = st.vx = st.vz = st.vy = 0; st.yaw = w.face; ctx.view.yaw = w.face + PI; if (Q) { Q.mem.money = max(0, (Q.mem.money || 0) - 5); Q.save?.(); }
      ui.say(`${stopI.ar}! حمد الله على السلامة`, `${stopI.en}. Fare 5, safe arrival`, 2.6); setTimeout(() => fade.style.opacity = 0, 250); }, 380);
  }
  // for tests: the whole shift in a few numbers, to be taken up again exactly where it was left
  const save = () => ({ next, t, dwell, stoppedHere, called, shouted, book: { ...book }, police: police && { done: police.done, warned: police.warned, shown: police.shown, held: police.held },
    aboard: aboard.map(w => [w.stop, w.to, w.seat]), waiting: waiting.map(w => [w.stop, w.to, w.going, w.a.x, w.a.z]), queue: queue.map(f => [aboard.indexOf(f.w), f.fare, f.paid, f.back]), asked: asked && { fare: asked.fare, paid: asked.paid, back: asked.back, opts: asked.opts, t: asked.t } });
  function load(m) {
    stop(); start(); for (const w of waiting) riders.drop(w.a); waiting = [];
    Object.assign(book, m.book); next = m.next; t = m.t; dwell = m.dwell; stoppedHere = m.stoppedHere; called = m.called; shouted = m.shouted; if (police && m.police) Object.assign(police, m.police);
    aboard = m.aboard.map(([s, to, seat]) => { const a = riders.add(p.x, p.y, p.z, p.yaw); riders.play(a, 'sit'); a.blob = .01; return { a, stop: s, to, seat, going: true }; });
    waiting = m.waiting.map(([s, to, going, x, z]) => { const a = riders.add(x, floorAt(x, z), z, 0); return { a, stop: s, to, going, seat: -1 }; });
    queue = m.queue.filter(f => f[0] >= 0).map(([i, fare, paid, back]) => ({ w: aboard[i], fare, paid, back, t: 0 })); if (m.asked) { asked = { ...m.asked }; showChange(); } if (next < STOPS.length) target();
  }
  return {
    start, stop, canRide, save, load, place, guide,
    get on() { return on; }, get next() { return next; }, get door() { return door; }, get travel() { return travel; }, get aboard() { return aboard.length; }, get waiting() { return waiting.length; }, get book() { return book; },
    bump(v) { if (on && book) book.comfort -= min(14, v * 1.6); },
    key(code) {
      if (/^Digit[1-5]$/.test(code)) { const i = +code[5] - 1;
        if (travel) { ride(i); return true; }
        if (asked && i < 3) { settle(i); return true; }
        if (police?.shown && !police.done && i < 2) { answer(i); return true; }
        return false; }
      if (code === 'KeyF' && on) return callOut();
      if (code === 'KeyJ') { if (travel) { travel = false; ui.change(''); return true; } if (canRide()) { travel = true; ui.change(`<b>على فين؟ · Where to?</b>${STOPS.map((s, i) => `<kbd>${i + 1}</kbd> ${s.en} `).join('')}`); return true; } }
      return false;
    },
    step(dt) {
      if (travel && !canRide()) { travel = false; ui.change(''); }
      if (!on) return;
      t += dt; if (p.ax < -6.5 && aboard.length) book.comfort -= dt * 5;
      people(dt); if (!on) return; atStop(dt, abs(p.vf) < 1); if (!on) return; nextFare(dt); fly(dt); checkpoint(dt);
    },
    draw(dt, shown = true) {
      if (!riders) return; riders.group.visible = shown; const cam = ctx.cam.position;
      riders.tick(dt, cam.x, cam.z); guide.draw(dt, on && shown && !stoppedHere ? STOPS[next] : null);
      if (on && STOPS[next]) { spot.draw(dt, ctx.st, !stoppedHere); } else spot.mesh.visible = false;
    },
    status: () => on && STOPS[next] ? `${STOPS[next].en} ${Math.round(hypot(p.x - kerb(STOPS[next]).x, p.z - kerb(STOPS[next]).z))} m · ${aboard.length} aboard · ${book.fares + book.tips} ج` : '',
  };
}
