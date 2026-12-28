// Delivery mode: the rider stand, getting on and off, the keys, the camera, and the orders that keep coming.
import * as THREE from 'three';
import { makeBike, DIM, ORANGE } from './bike.js';
import { makeStand } from './stand.js';
import { ride, makeState, CIRCLES } from './ride.js';
import { SHOPS, CUSTOMERS } from './jobs.js';
import { keys } from './keys.js';
import { makeSpot } from '../quests/spot.js';
import { makeStore } from '../shop/store.js';
import { makeWay } from '../sawwaq/way.js';
import { pose } from '../../anim.js';
const T = `../../${globalThis.KH_TOWN}`;
const { ROADS } = await import(`${T}/plan.js`);
const { solids } = await import(`${T}/compound-kit.js`);
const { parked } = await import(`${T}/cars-net.js`);
const { sin, cos, PI, abs, min, max, hypot, atan2, round, random } = Math;
const rtl = s => '\u2067' + s + '\u2069';

const css = `#tb{position:fixed;right:18px;top:max(96px,calc(env(safe-area-inset-top) + 96px));width:272px;z-index:2;font-family:system-ui,"Geeza Pro",sans-serif;color:#fff;pointer-events:none}
#tb>div{background:#1b120cf2;border:1px solid #ff5a0088;border-radius:14px;padding:11px 14px;margin-bottom:8px}#tb h3{margin:0 0 4px;font-size:12px;letter-spacing:.08em;color:#ff8a3d;text-transform:uppercase;display:flex;justify-content:space-between}
#tb b{display:block;font-size:16px}#tb i{display:block;font-style:normal;direction:rtl;text-align:right;font-size:15px;color:#ffd9bd}#tb p{margin:5px 0;font-size:13px;opacity:.9}
#tb .bar{height:7px;background:#fff2;border-radius:4px;overflow:hidden;margin:4px 0}#tb .bar s{display:block;height:100%;background:#46d36b}
#tb .btns{display:flex;gap:8px;margin-top:7px;pointer-events:auto}#tb button{flex:1;font:600 13px system-ui;border-radius:8px;border:1px solid #ff5a00;background:#ff5a00;color:#fff;padding:6px;cursor:pointer}#tb button+button{background:transparent}
#tb kbd{background:#0004;border-radius:4px;padding:0 5px;margin-right:5px}#tbask{position:fixed;left:50%;bottom:19%;transform:translateX(-50%);z-index:2;background:#1b120cf0;border:1px solid #ff5a00;border-radius:12px;padding:10px 18px;text-align:center;color:#fff;font:14px system-ui,"Geeza Pro",sans-serif;pointer-events:none}
#tbask b{display:block;font-size:17px}#tb [hidden],#tb[hidden],#tbask[hidden]{display:none}
body.tb-ride #bar>:not([data-mod=talabat]):not([data-mod=bigmap]):not([data-mod=photo]):not([data-act=sound]){display:none}
body:not(.tb-ride) #bar>[data-tb=ride]{display:none}#bar [data-mod=talabat][aria-pressed=true]{border-color:#ff5a00;background:#ff5a0055}
@media (max-width:700px){#tb{width:210px;right:8px}}`;

export async function make(ctx) {
  const { st, city, S, cam, view, custom } = ctx, cars = city.parts.cars;
  const Qs = () => ctx.mods.find(m => m.Q)?.Q, store = makeStore(ctx);
  const solid = solids(city), world = { solve: (x, z, r, y0, y1) => city.solve(x, z, r, y0, y1), floor: (x, z, y) => city.floor(x, z, y) };
  const free = (x, z, r = .9) => { const y = city.floor(x, z, 1), q = city.solve(x, z, r, y, y + 1.7); return y < .6 && hypot(q.x - x, q.z - z) < .03; };
  // ---- the rider stand: an open corner of the square beside the road, clear of the ahwa, the shop and the Ramadan tables, facing the road
  const spotOf = (h, lx, lz) => [h.x + cos(h.yaw) * lx + sin(h.yaw) * lz, h.z - sin(h.yaw) * lx + cos(h.yaw) * lz];
  const roomy = h => { for (let lx = -2.4; lx <= 3.4; lx += .6) for (let lz = -1.6; lz <= 2.6; lz += .6) if (!free(...spotOf(h, lx, lz), .4)) return false; for (let lz = 2.6; lz <= 9; lz += .7) if (!free(...spotOf(h, 2.3, lz), .5)) return false; return true; };
  const HOME = (() => { const list = []; for (const x of [13, 12, 14, -12, -13, -14, 16, -16, 38, 41, 44]) for (const z of [-97, -95, -99, -93, -101, -91, -105]) list.push({ x, z, yaw: x > 0 && x < 30 ? -PI / 2 : PI / 2 }); return list.find(roomy) || list[0]; })();
  HOME.y = city.floor(HOME.x, HOME.z, 1); [HOME.bx, HOME.bz] = spotOf(HOME, 2.3, .4);
  const stand = makeStand(); stand.position.set(HOME.x, HOME.y, HOME.z); stand.rotation.y = HOME.yaw; S.add(stand);
  for (const [lx, lz, hx, hz] of stand.userData.solids) { const [x, z] = spotOf(HOME, lx, lz); solid.add(x, z, hx, hz, HOME.y, HOME.y + 2.4, HOME.yaw); }
  const SPOT = (([x, z]) => ({ x, z }))(spotOf(HOME, .8, 1.35)), homeSpot = makeSpot(S, { x: SPOT.x, y: city.floor(SPOT.x, SPOT.z, 1), z: SPOT.z, r: .65, color: ORANGE });

  // ---- the bike
  const bike = makeBike(); S.add(bike.root);
  const p = makeState(HOME.bx, HOME.bz, HOME.yaw, city.floor(HOME.bx, HOME.bz, 1));
  const park = () => { p.parked = true; p.roll = -.13; p.steer = .35; p.vx = p.vz = p.w = p.vf = p.sus = p.sv = 0; p.pitch = 0; p.brake = false; };
  const goHome = () => { Object.assign(p, makeState(HOME.bx, HOME.bz, HOME.yaw, city.floor(HOME.bx, HOME.bz, 1))); park(); };
  park();
  const body = solid.add(p.x, p.z, .3, .95, p.y, p.y + 1.3, p.yaw);
  const points = [0, 1].map(() => ({ x: 1e5, y: 0, z: 1e5, r: .8, vx: 0, vz: 0 })); cars.obstacles?.push(...points);
  const way = makeWay(city, p);
  let riding = false, hand = false, camYaw = 0, knockT = 0, warnT = 0, hornT = 0;
  const update = city.update; city.update = (dt, time, hero) => { update.call(city, dt, time, hero && riding ? { ...hero, riding: abs(p.vf) > 4, vx: p.vx, vz: p.vz } : hero); if (riding) way.carry(min(dt, .05)); };

  // ---- how he sits, worked out from his own measures so hands and feet land on the grips and pegs
  const rig = ctx.rig, hipDrop = rig.side.L.hip.y;
  const base = pose({ h: (DIM.seat + .062 + hipDrop) / rig.H0, hz: -.27, pp: .12, sp: .26, np: -.22, fx: DIM.peg[0] + .015, fz: DIM.peg[2] + .03, fl: DIM.peg[1] + .02, fp: 0, fy: .12, kx: .13, ky: 0, kz: 1, ik: 1, ey: -.9, c: .86 });
  const SIT = { ...base };
  custom.tbride = { free: true, ghost: true, step() {
    const lift = p.sus; SIT.h = base.h + lift / rig.H0; SIT.ny = p.steer * .5; SIT.sp = base.sp + max(0, abs(p.vf) - 6) * .008 + (p.brake ? -.05 : 0);
    for (const [s, k] of [['L', 1], ['R', -1]]) { const g = bike.grip(p.steer, k); SIT[s + 'tx'] = g.x * k; SIT[s + 'ty'] = g.y + lift; SIT[s + 'tz'] = g.z; }
    // at a stop his left foot goes down to the road
    const down = max(0, 1 - abs(p.vf) / 1.2); SIT.Lfx = base.Lfx + down * .17; SIT.Lfl = base.Lfl * (1 - down); SIT.Lfz = base.Lfz - down * .14;
    st.x = p.x; st.z = p.z; st.base = p.y; st.y = 0; st.vx = p.vx; st.vz = p.vz; st.vy = st.off = st.flip = 0; st.yaw = p.yaw; st.an = p.pitch; st.roll = p.roll; st.c = 0; return SIT; } };

  // ---- screen
  const style = document.createElement('style'); style.textContent = css; document.head.append(style);
  const panel = document.createElement('div'); panel.id = 'tb'; panel.hidden = true; document.body.append(panel);
  const askEl = document.createElement('div'); askEl.id = 'tbask'; askEl.hidden = true; document.body.append(askEl);
  if (ctx.TEST) panel.style.display = askEl.style.display = 'none';
  const say = (ar, en, s = 2.8) => Qs()?.say(rtl(ar), en, s);
  const btn = (key, label, fn, rideOnly) => { const b = ctx.button?.('talabat', key, label, down => { if (down) fn(); }); if (b && rideOnly) b.dataset.tb = 'ride'; return b; };
  const modeBtn = btn('G', 'Delivery: off', () => toggle()); modeBtn?.setAttribute('aria-pressed', 'false');
  btn('E', 'Take order', () => accept(), true); btn('R', 'Skip', () => skip(), true); btn('H', 'Horn', () => horn(), true); btn('X', 'Back on road', () => unstick(), true);
  const setMode = on => { document.body.classList.toggle('tb-ride', on); if (modeBtn) { modeBtn.setAttribute('aria-pressed', on); modeBtn.lastChild.textContent = 'Delivery: ' + (on ? 'on' : 'off'); } };

  // ---- orders
  let job = null, wait = 0, done = 0, earned = 0, lastKey = '', spot = null, offerT = 0, guideT = 0, beacon = null, clock = 0;
  const kerb = ([id, v, side]) => {
    const r = ROADS.find(r => r.id === id); if (!r) return null;
    for (let k = 0; k < 40; k++) for (const d of [r.road - 1.1, r.road - 2.8]) { const s = v + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 2, x = r.axis === 'z' ? r.c + side * d : s, z = r.axis === 'z' ? s : r.c + side * d; if (free(x, z, 1.1) && !parked.some(v => abs(v.x - x) < 3.4 && abs(v.z - z) < 3.4)) return { x, z, y: city.floor(x, z, 1) }; }
    return null;
  };
  const pick = (list, ok) => { const l = list.map(o => ({ o, k: random() })).sort((a, b) => a.k - b.k); for (const { o } of l) { const q = kerb(o.at); if (q && ok(q)) return { ...o, ...q }; } return null; };
  let lastShop = '', lastCust = '';
  function offer() {
    const shop = pick(SHOPS, q => hypot(q.x - p.x, q.z - p.z) > 30 && hypot(q.x - p.x, q.z - p.z) < 190) || pick(SHOPS, () => true);
    const cust = shop && (pick(CUSTOMERS.filter(c => c.ar !== lastCust), q => { const d = hypot(q.x - shop.x, q.z - shop.z); return d > 50 && d < 230; }) || pick(CUSTOMERS, q => hypot(q.x - shop.x, q.z - shop.z) > 30));
    if (!cust || shop.ar === lastShop && random() < .7) { wait = .3; return; }
    const d = hypot(shop.x - p.x, shop.z - p.z) + hypot(cust.x - shop.x, cust.z - shop.z);
    job = { state: 'offer', shop, cust, dist: d, pay: round(14 + d / 11), limit: round(d / 6.5 + 28), left: 0, cond: 100 }; offerT = 22; lastShop = shop.ar; lastCust = cust.ar;
    say('أوردر جديد!', 'New order: press E to take it, R to skip', 2.4);
  }
  const target = () => job?.state === 'pickup' ? job.shop : job?.state === 'drop' ? job.cust : null;
  function clearSpot() { if (spot) { S.remove(spot.mesh); spot.mesh.material.dispose(); spot = null; } if (beacon) beacon.g.visible = false; }
  function mark() {
    clearSpot(); const t = target(), Q = Qs(); if (!t) return;
    spot = makeSpot(S, { x: t.x, y: t.y, z: t.z, r: 2.2, color: job.state === 'pickup' ? ORANGE : 0x46d36b });
    if (Q) { beacon ||= Q.beacon({ x: 0, z: 0, color: 0xff8a3d, h: 22, r: .3 }); beacon.g.position.set(t.x, t.y, t.z); }
    guideT = .2;
  }
  const unguide = () => { guideT = 0; const M = globalThis.KH_MAP; if (M?.goal?.id === 'tb-job') M.guide(null); };
  function accept() { if (!riding || job?.state !== 'offer') return; job.state = 'pickup'; job.left = job.limit; mark(); say('تمام، رايح أستلم', 'On the way to ' + job.shop.en, 2.4); }
  function skip() { if (!riding || job?.state !== 'offer') return; job = null; wait = 1.6; say('مش مشكلة، غيره', 'No problem, the next one', 1.6); }
  function arrived() {
    const Q = Qs();
    if (job.state === 'pickup') { job.state = 'drop'; bike.lidOpen(); unguide(); mark(); say('الأوردر في الصندوق، يلا!', 'Loaded: ' + job.shop.food[1] + ' for ' + job.cust.en, 3); return; }
    const late = job.left <= 0, fresh = job.cond / 100, base = job.cond < 25 ? round(job.pay / 2) : job.pay, tip = late || job.cond < 25 ? 0 : round(job.pay * .6 * fresh * fresh * (.4 + .6 * job.left / job.limit)), total = base + tip;
    if (Q) { Q.mem.money = store.money() + total; Q.save(); }
    bike.lidOpen(); done++; earned += total; unguide(); clearSpot(); Q?.target(null); Q?.hud(null);
    job.result = { base, tip, total, late }; job.state = 'paid'; wait = 4.2;
    if (job.cond < 60) say('إيه ده؟ الأكل متبهدل!', 'What is this? The food is all over the box! +' + total + ' EGP', 4);
    else if (late) say('اتأخرت أوي يا كابتن', 'Very late, captain. No tip. +' + total + ' EGP', 4);
    else say(job.cust.line[0], job.cust.line[1] + '  +' + total + ' EGP' + (tip ? ' (tip ' + tip + ')' : ''), 4);
  }
  let shown = '';
  function render() {
    let h = `<div><h3><span>طلبات · Delivery</span><span>${store.money()} EGP</span></h3><p>${done} delivered · ${earned} EGP this shift</p></div>`;
    if (job?.state === 'offer') h += `<div><h3><span>New order</span><span>${Math.ceil(offerT)} s</span></h3><b>${job.shop.en}</b><i>${job.shop.ar}</i><p>${job.shop.food[1]}<br>${rtl(job.shop.food[0])}</p><p>To <b style="display:inline;font-size:14px">${job.cust.en}</b> · ${rtl(job.cust.ar)}<br>${round(job.dist)} m · pays ${job.pay} EGP + tip · ${job.limit} s</p><div class="btns"><button data-a="accept"><kbd>E</kbd>Take it</button><button data-a="skip"><kbd>R</kbd>Skip</button></div></div>`;
    else if (target()) { const t = target(), c = job.cond; h += `<div><h3><span>${job.state === 'pickup' ? 'Pick up from' : 'Deliver to'}</span><span>${round(hypot(t.x - p.x, t.z - p.z))} m</span></h3><b>${t.en}</b><i>${t.ar}</i><p>${job.shop.food[1]}</p><p>Food ${round(c)}%</p><div class="bar"><s style="width:${c}%;background:${c > 70 ? '#46d36b' : c > 40 ? '#ffc24a' : '#ff5348'}"></s></div></div>`; }
    else if (job?.state === 'paid') h += `<div><h3><span>Delivered</span><span>+${job.result.total} EGP</span></h3><p>Order ${job.result.base} · tip ${job.result.tip} · food ${round(job.cond)}%${job.result.late ? ' · late' : ''}</p></div>`;
    else h += '<div><p>Waiting for the next order…</p></div>';
    if (h !== shown) { shown = h; panel.innerHTML = h; }
  }
  panel.addEventListener('pointerdown', e => { const a = e.target.closest('button')?.dataset.a; if (!a) return; e.preventDefault(); e.stopPropagation(); if (a === 'accept') accept(); else skip(); });

  // ---- getting on and off
  const nearStand = () => hypot(st.x - SPOT.x, st.z - SPOT.z) < 1.4 && abs(st.base + st.y - HOME.y) < .7;
  const nearBike = () => hypot(st.x - p.x, st.z - p.z) < 1.5 && abs(st.base + st.y - p.y) < .7;
  const taken = () => (Qs()?.places || []).some(q => q.on && hypot(st.x - q.x, st.z - q.z) < 2.8) || hypot(st.x - (globalThis.KH_SHOP?.x ?? 1e9), st.z - (globalThis.KH_SHOP?.z ?? 1e9)) < 7 || hypot(st.x - 24, st.z + 98) < 3.5;   // G belongs to them there
  const canMount = () => !riding && !st.riding && st.mode === 'ground' && (nearStand() || nearBike() && !taken());
  function enter() {
    const Q = Qs(); if (riding) return; if (Q?.now) { say('خلص اللي في إيدك الأول', 'Finish what you are doing first', 2); return; }
    if (!nearBike()) goHome();
    riding = true; p.parked = false; p.roll = 0; p.steer = 0; hand = false; body.on = false; camYaw = p.yaw; view.orb = 0; st.combat = 0; knockT = 1;
    Q?.begin({ id: 'talabat', title: 'Delivery', route: true, quit: () => { if (riding) leave(true); } }); Q?.peace(true);
    ctx.go('tbride', .22); setMode(true); panel.hidden = false; job = null; wait = 2.2; done = 0; earned = 0; shown = '';
    say('شيفت دليفري، يلا يا كابتن', 'Delivery mode on. Orders are coming.', 2.6);
  }
  function leave(forced) {
    if (!riding) return; const Q = Qs();
    riding = false; hand = false; setMode(false); panel.hidden = true; unguide(); clearSpot(); job = null; Q?.target(null); Q?.hud(null);
    park(); body.on = true;
    let out = null; for (const [lx, lz] of [[.95, 0], [-.95, 0], [.95, -.8], [-.95, -.8], [0, -1.6], [0, 1.6]]) { const x = p.x + cos(p.yaw) * lx + sin(p.yaw) * lz, z = p.z - sin(p.yaw) * lx + cos(p.yaw) * lz; if (free(x, z, .34)) { out = [x, z]; break; } }
    out ||= [p.x, p.z];
    st.x = out[0]; st.z = out[1]; st.base = city.floor(st.x, st.z, p.y + .5); st.y = st.vx = st.vz = st.vy = st.an = st.roll = 0; st.yaw = p.yaw; ctx.go('ground', .2); view.yaw = st.yaw + PI; view.orb = 0; homeSpot.disarm();
    if (!forced && Q?.now?.id === 'talabat') { Q.now.quit = null; Q.stop('end', { title: 'Shift over', text: done + ' delivered, ' + earned + ' EGP' }); }
  }
  function toggle() {
    if (riding) { if (abs(p.vf) > 3) { say('هدي الأول', 'Slow down first', 1.4); return; } leave(); return; }
    if (canMount()) enter(); else { globalThis.KH_MAP?.guide('talabat'); say('روح على استاند طلبات في الميدان', 'Go to the orange rider stand in the square (yellow line on the map)', 3.5); }
  }
  function unstick() {
    if (!riding) return; let best = null;
    for (const r of ROADS) { if (r.elev) continue; const z = r.axis === 'z', v = max(r.a + 4, min(r.b - 4, z ? p.z : p.x)); for (const dir of [1, -1]) { const lat = r.c + (z ? -dir : dir) * r.lane, x = z ? lat : v, zz = z ? v : lat, d = hypot(x - p.x, zz - p.z); if ((!best || d < best.d) && free(x, zz, 1)) best = { x, z: zz, d, yaw: z ? (dir > 0 ? 0 : PI) : dir * PI / 2 }; } }
    if (best) { Object.assign(p, makeState(best.x, best.z, best.yaw, city.floor(best.x, best.z, 1))); camYaw = p.yaw; city.show(p.x, p.z); say('رجعنا على الطريق', 'Back on the road', 1.6); }
  }
  function horn() { if (!riding || hornT > 0) return; hornT = .8; cars.onHonk?.(p.x, p.z, 'motorbike'); say('بيب بيب', 'Beep beep', .8); }

  // keys he owns in the saddle are taken before the other features hear them
  const OWN = /^(Space|KeyG|KeyE|KeyR|KeyH|KeyX|KeyC|KeyF|KeyJ|KeyK|KeyZ|KeyV|KeyT|Digit[1-5])$/;
  keys.take = (e, down) => {
    const code = e.code; if (e.metaKey || e.ctrlKey || globalThis.KH_MAP?.open) return false;
    if (!riding) { if (down && !e.repeat && code === 'KeyG' && canMount() && !Qs()?.now) { enter(); return true; } return false; }
    if (!OWN.test(code) || code === 'KeyT') return false;
    if (code === 'Space') hand = down;
    if (!down || e.repeat) return true;
    if (code === 'KeyG') toggle(); else if (code === 'KeyE') accept(); else if (code === 'KeyR') skip(); else if (code === 'KeyH') horn(); else if (code === 'KeyX') unstick(); else if (code === 'KeyC') { view.orb = 0; camYaw = p.yaw; }
    return true;
  };

  // ---- people in front: he brakes for them, whatever the throttle says
  function guard() {
    const reach = 1.15 + p.vf * p.vf / 18, lists = [city.parts.people?.people, globalThis.KH_MAW2AF?.sim?.folk?.agents];
    for (const list of lists) if (list) for (const a of list) { if (abs(a.x - p.x) > 9 || abs(a.z - p.z) > 9 || a.gone || a.inside) continue; const dx = a.x - p.x, dz = a.z - p.z, f = dx * sin(p.yaw) + dz * cos(p.yaw), l = dx * cos(p.yaw) - dz * sin(p.yaw);
      if (abs(l) > .6 || f < 0 || f > reach) continue; const top = Math.sqrt(2 * 10 * max(0, f - 1)), vf = p.vx * sin(p.yaw) + p.vz * cos(p.yaw);
      if (vf > top) { p.vx -= sin(p.yaw) * (vf - top); p.vz -= cos(p.yaw) * (vf - top); if (vf - top > 2 && warnT <= 0) { warnT = 3; say('حاسب يا كابتن!', 'Watch out, captain!', 1.6); } } }
  }
  function knocked(k) {
    if (k.v < 2.2 || knockT > 0) return; knockT = .6; st.shake = min(1, k.v / 10); p.sv -= .5;
    if (job?.state === 'drop') { const lost = round(min(45, (k.v - 1.5) * 6)); job.cond = max(0, job.cond - lost); say('يا ساتر! الأكل!', 'Careful, the food! −' + lost + '%', 1.8); } else if (k.v > 5) say('يا ساتر!', 'Good heavens!', 1.4);
  }
  // ---- the camera behind him
  const V = new THREE.Vector3(), L = new THREE.Vector3();
  function camera(dt) {
    camYaw += atan2(sin(p.yaw - camYaw), cos(p.yaw - camYaw)) * (1 - Math.exp(-dt * 4.2));
    const a = camYaw + view.orb, v = abs(p.vf), d = 4.3 + min(1.5, v * .09), up = 2.15 + (view.pitch - ctx.HOME.pitch) * 4;
    L.set(p.x + sin(camYaw) * .9, p.y + 1.18, p.z + cos(camYaw) * .9); V.set(p.x - sin(a) * d, p.y + max(.7, up), p.z - cos(a) * d);
    const t = city.ray(L.x, L.y, L.z, V.x, V.y, V.z, .25); if (t < 1) V.lerpVectors(L, V, max(.22, t - .03));
    cam.position.copy(V); cam.lookAt(L); view.yaw = camYaw + PI + view.orb;
    const fov = 52 + min(10, v * .6); if (abs(cam.fov - fov) > .05) { cam.fov += (fov - cam.fov) * min(1, dt * 6); cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
  }
  const api = {
    step(dt, inp) {
      clock += dt; knockT -= dt; warnT -= dt; hornT -= dt;
      if (!riding) return;
      if (st.mode !== 'tbride') { ctx.go('tbride', .1); }
      const il = hypot(inp.ix, inp.iz);
      way.update(dt, p.vf < -.3 ? -1 : 1, hornT > 0 ? 6 : abs(p.vf) > .5 ? 2 + abs(p.vf) * .5 : 0);
      const k = ride(p, dt, { gas: il ? max(-1, min(1, inp.iz * 1.45)) : 0, turn: il && abs(inp.ix) > .05 ? max(-1, min(1, inp.ix * 1.45)) : 0, hand }, world);
      if (k) knocked(k);
      guard();
      if (!job || job.state === 'paid') { if ((wait -= dt) <= 0) { job = null; offer(); } return; }
      if (job.state === 'offer') { if ((offerT -= dt) <= 0) { job = null; wait = 1.5; } return; }
      job.left -= dt;
      if (spot?.step(dt, st, true, .3)) arrived();
    },
    draw(dt) {
      const Q = Qs();
      if (riding) p.parked = false;
      bike.set(p, dt); body.x = p.x; body.z = p.z; body.yaw = p.yaw; body.y0 = p.y; body.y1 = p.y + 1.3;
      CIRCLES.filter((_, i) => i !== 1).forEach((off, i) => { const o = points[i]; o.x = riding ? p.x + sin(p.yaw) * off : 1e5; o.z = p.z + cos(p.yaw) * off; o.y = p.y; o.vx = p.vx; o.vz = p.vz; });
      bike.root.visible = riding || hypot(p.x - cam.position.x, p.z - cam.position.z) < 90;
      stand.visible = hypot(HOME.x - cam.position.x, HOME.z - cam.position.z) < 120;
      // left far away, it is taken back to the stand
      if (!riding && hypot(p.x - HOME.bx, p.z - HOME.bz) > 1 && hypot(p.x - st.x, p.z - st.z) > 70) goHome();
      homeSpot.draw(dt, st, !riding && !Q?.now);
      const prompt = canMount() && !Q?.now; askEl.hidden = !prompt;
      if (prompt) { const h = '<b>طلبات · Delivery run</b><kbd>G</kbd> Get on and start taking orders'; if (askEl.dataset.h !== h) askEl.innerHTML = askEl.dataset.h = h; }
      if (!riding) return;
      const t = target();
      spot?.draw(dt, st, true, .5); if (beacon) beacon.g.visible = !!t && hypot(t.x - p.x, t.z - p.z) > 7;
      if (Q) { Q.target(t ? { x: t.x, y: t.y + 2.2, z: t.z } : null);
        if (t) { const s = job.left; Q.hud(s > 0 ? Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') : 'Late', (job.state === 'pickup' ? 'Pick up · ' : 'Deliver · ') + t.en + ' · ' + round(abs(p.vf) * 3.6) + ' km/h'); }
        else Q.hud(round(abs(p.vf) * 3.6) + ' km/h', p.stuck > 2.5 ? 'X puts you back on the road' : 'W A S D ride · Space brake · H horn · G stop'); }
      if (guideT > 0 && (guideT -= dt) <= 0) { const M = globalThis.KH_MAP; if (M && t) { M.guide('tb-job'); if (M.goal?.id !== 'tb-job') guideT = .4; } }
      render(); camera(dt);
    },
    blur() { hand = false; },
    reset() { if (riding) leave(true); goHome(); homeSpot.reset(); },
  };
  // map pins
  globalThis.KH_TALABAT_PLACES = () => { const l = [{ id: 'talabat', cat: 'play', icon: 'bag', ar: 'استاند طيارين طلبات', en: 'Talabat rider stand', x: HOME.x, z: HOME.z, text: 'Take the delivery bike and carry orders around the city for pay and tips.', keys: 'G', main: true }], t = target();
    if (t) l.push({ id: 'tb-job', cat: 'food', icon: 'bag', ar: t.ar, en: t.en, x: t.x, z: t.z, text: job.state === 'pickup' ? 'Pick the order up here.' : 'Deliver the order here.', main: true, live: true, now: 'Your order' }); return l; };
  globalThis.KH_TALABAT = { HOME, SPOT, p, world, bike, enter, leave, accept, skip, get riding() { return riding; }, get job() { return job; }, offer: () => { wait = 0; },
    // for tests: stand the bike somewhere
    put(x, z, yaw) { Object.assign(p, makeState(x, z, yaw, city.floor(x, z, 1))); camYaw = yaw; city.show(x, z); } };
  return api;
}
