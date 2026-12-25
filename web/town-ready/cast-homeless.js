// People who live on the street: under the October flyover between its piers, and by the walls of the Mokattam tunnel's walkways.
// makeHomeless(ctx, cast, ui) -> { update(dt), key(code, down), reset(), people, sites, stats, tea }
import * as THREE from 'three';
import * as T from './cast-things.js';
import { CLIPS } from './cast-clips.js';
import { DECK } from './plan.js';
import { edges } from './people-nav.js';
import { GOODS } from './mart-goods.js';
const { sin, cos, PI, max, min, abs, hypot, atan2 } = Math;
const Z = DECK.z, BZ = 43;

// who is where. d = [dx, dz, yaw] from the site's middle; base = what they do; seat = 'ground' | 'crate' | 'stand' | 'squat' | 'sleep'
const SITES = [
  { id: 'tea', at: [-99, Z], fire: [0, 0], guest: [0, 1.15, PI], things: 'tea', who: [
    { kind: 'homeless4', d: [-1.05, .15, PI / 2], seat: 'crate', base: ['sittea'], prop: 'glass', name: 'أم سيد · Um Sayed' },
    { kind: 'homeless5', d: [.95, .1, -PI / 2], seat: 'ground', base: ['warm', 'sittalk', 'sitground'], name: 'عم رمضان · Uncle Ramadan' },
    { kind: 'homeless3', d: [.1, -1.1, 0], seat: 'ground', base: ['sitknees', 'sittalk'], name: 'حمادة · Hamada' }] },
  { id: 'beds', at: [-47, Z + .4], things: 'beds', who: [
    { kind: 'homeless2', d: [-.6, -.5, PI / 2], seat: 'sleep', base: ['sleep'], name: 'عم فتحي · Uncle Fathi' },
    { kind: 'homeless1', d: [1.45, .5, -1.9], seat: 'ground', base: ['sitground', 'drink'], prop: 'glass', name: 'عم صابر · Uncle Saber' }] },
  { id: 'sort', at: [31, Z], things: 'sort', who: [
    { kind: 'homeless3', d: [-.55, 0, PI / 2 + .25], seat: 'squat', base: ['sort'], prop: 'bottle', name: 'كريم · Karim' }] },
  { id: 'cat', at: [57, Z + .2], things: 'cat', who: [
    { kind: 'homeless5', d: [-.45, 0, PI / 2], seat: 'squat', base: ['feed'], name: 'عم نصر · Uncle Nasr' }] },
  { id: 'west', at: [-319, Z - .4], things: 'beds', who: [
    { kind: 'homeless1', d: [-.6, -.5, PI / 2], seat: 'sleep', base: ['sleep'], name: 'عم صابر · Uncle Saber' },
    { kind: 'homeless2', d: [1.45, .45, -1.9], seat: 'ground', base: ['sitknees'], name: 'عم فتحي · Uncle Fathi' }] },
  { id: 'tunW', at: [212, BZ + 6.45], wall: 1, things: 'wall', who: [
    { kind: 'homeless2', d: [-1.0, .05, PI / 2], seat: 'sleep', base: ['sleep'], name: 'عم محمود · Uncle Mahmoud' },
    { kind: 'homeless4', d: [1.1, .12, PI], seat: 'ground', base: ['sitground'], name: 'أم هناء · Um Hanaa' }] },
  { id: 'tunE', at: [266, BZ - 6.45], wall: -1, fire: [.2, .05], things: 'wall', who: [
    { kind: 'homeless5', d: [-.65, .05, .5], seat: 'ground', base: ['warm'], name: 'عم رمضان · Uncle Ramadan' },
    { kind: 'homeless3', d: [1.0, 0, -.45], seat: 'ground', base: ['sitknees', 'sittalk'], name: 'وائل · Wael' }] },
  { id: 'portal', at: [299.2, BZ + 6.3], wall: 1, things: 'portal', who: [
    { kind: 'homeless1', d: [.2, 0, PI - .35], seat: 'stand', base: ['standdrink'], prop: 'glass', name: 'عم جابر · Uncle Gaber' }] },
];
const THANKS = {
  money: [['ربنا يخليك يا ابني', 'God keep you, son'], ['كتر خيرك يا باشا', 'Much obliged to you'], ['ربنا يفتحها عليك', 'May God open doors for you'], ['الله يسترك دنيا وآخرة', 'God shelter you, here and after']],
  food: [['تسلم إيدك', 'Bless your hands'], ['ربنا يديم عليك النعمة', 'May your blessings last'], ['جيت في وقتك', 'You came just in time']],
  look: [['السلام عليكم يا ابني', 'Peace be upon you, son'], ['اتفضل، الشاي موجود', 'Come, there is tea'], ['إزيك يا بطل؟', 'How are you, champ?']],
  hit: [['يا ساتر! بالراحة يا ابني', 'Heavens! Easy, son'], ['إحنا ما عملنالكش حاجة', 'We did you no harm']],
  tea: [['اقعد، الدنيا مش هتطير', 'Sit, the world will wait'], ['زمان كنت سواق نقل، لفيت مصر كلها', 'I drove trucks once, all over Egypt'], ['الكوبري ده سقف برضه، الحمد لله', 'This bridge is a roof too, thank God'], ['شاي بالنعناع، ما يتقالش عليه لأ', 'Tea with mint: you cannot say no']],
};
const pick = (a, r) => a[r() * a.length | 0];

export async function makeHomeless(ctx, cast, ui) {
  const { city, st, S, custom } = ctx, rnd = T.seeded(4177), M = T.mats();
  const root = new THREE.Group(); root.name = 'cast-street'; S.add(root);
  const solids = T.solids(city);
  // the tunnel's walkway is narrow: people on foot keep to the road side of it, clear of those who live by its wall
  for (const e of edges) if (e.kind === 'tunnel') e.hw = min(e.hw, .4);
  const people = [], sites = [];
  const floorAt = (x, z) => city.floor(x, z, .5);
  const freeAt = (x, z, r) => { const q = city.solve(x, z, r, .2, 1.7); return abs(q.x - x) + abs(q.z - z) < .03; };

  for (const def of SITES) {
    // find room: along the site's own line first, so it never grows into a stall, a pier or the wall
    let [x, z] = def.at;
    const fits = (x, z) => def.wall ? [-1.6, 0, 1.6].every(d => freeAt(x + d, z - def.wall * .25, .3)) : [[0, 0], [-1.3, 0], [1.3, 0], [0, -1.2], [0, 1.2], [-1.5, -.6], [1.5, .6]].every(([a, b]) => freeAt(x + a, z + b, .34));
    for (const off of [0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6, -6, 8, -8]) if (fits(def.at[0] + off, def.at[1])) { x = def.at[0] + off; break; }
    const y = floorAt(x, z), site = { id: def.id, x, z, y, people: [], group: new THREE.Group(), fire: null, guest: null }, g = [], wall = def.wall || 0;
    const solid = (cx, cz, hx, hz, h, yaw = 0) => solids.add(x + cx, z + cz, hx, hz, y - .2, y + h, yaw);
    const add = (list, a, b, yaw = 0, h = 0) => { const f = h ? null : T.footprint(list); if (f) solid(a + f.cx * cos(yaw) + f.cz * sin(yaw), b - f.cx * sin(yaw) + f.cz * cos(yaw), f.hx, f.hz, f.h, yaw); g.push(...T.put(list, a, h, b, yaw)); };
    for (const w of def.who) {
      const [dx, dz, yaw] = w.d, p = cast.spawn(w.kind, { x: x + dx, y: y + (w.seat === 'sleep' ? -.045 : 0), z: z + dz, yaw, seed: people.length * 7 + 3, clip: w.base[0] });
      p.gaze = null; const h = { p, w, site, dx, dz, yaw, state: 'rest', t: rnd() * 6, bi: 0, hit: 0, given: 0, saidAt: -99, name: w.name, seat: w.seat };
      if (w.prop) p.hold(w.prop);
      people.push(h); site.people.push(h);
      if (w.seat !== 'sleep') solid(dx, dz, .26, .26, 1.1);
      if (w.seat === 'crate') add(T.crate(), dx - sin(yaw) * .06, dz - cos(yaw) * .06, yaw);
      else if (w.seat === 'ground') add(T.cardboard(.82, .86, rnd), dx + sin(yaw) * .1, dz + cos(yaw) * .1, yaw);
    }
    // ---- what lies about
    if (def.things === 'tea') {
      add(T.teapot(), .28, .3, .6); add(T.glassTea(), .42, .14); add(T.glassTea(false), -.3, .42); add(T.newspaper(), -.12, .5, .4); add(T.bread(rnd), -.16, .5, 0, .012);
      add(T.crate(0x8a9a8a), def.guest[0], def.guest[1] + .06, def.guest[2]); add(T.bag(0x2a2a30, 1.15, rnd), -1.9, -.5); add(T.bag(0x9ab8d0, .85, rnd), -1.65, -.85); add(T.bedding(rnd), 1.85, -.45, -.5); add(T.sack(.9, rnd, false), -1.8, .7, 2); add(T.bucket(rnd), 1.6, .75, 1);
      site.guest = { x: x + def.guest[0], z: z + def.guest[1], yaw: def.guest[2] };
    } else if (def.things === 'beds') {
      add(T.cardboard(1.06, 2.15, rnd), -.6, -.5, PI / 2); add(T.bedding(rnd), 1.75, -.55, .2); add(T.bag(0x222226, 1.2, rnd), -1.95, -.2); add(T.bag(0xdedad0, .8, rnd), -1.9, .25); add(T.crate(0x8a7a6a, .3), .8, .75, .3); add(T.glassTea(false), .72, .72, 0, .3); add(T.teapot(), .92, .78, 2, .3); add(T.sack(.85, rnd, false), 2.25, .1, 1); for (let i = 0; i < 3; i++) add(T.bottle(rnd, false), .35 + i * .09, .95 - i * .03);
    } else if (def.things === 'sort') {
      add(T.sack(1.15, rnd), .3, .28); add(T.sack(1, rnd, false), .65, -.45, 2); for (let i = 0; i < 26; i++) add(T.bottle(rnd), -.15 + rnd() * .55 - .28, -.45 - rnd() * .5); add(T.handcart(rnd), 2.1, -.2, PI / 2 + .12); add(T.cardboard(.7, .9, rnd), -1.55, .35, .5); add(T.bag(0x26262a, 1, rnd), -1.6, .3);
    } else if (def.things === 'cat') {
      add(T.newspaper(), .32, .05, .5); add([T.skin(new THREE.CylinderGeometry(.06, .05, .025, 14), 0x8a9aa4, 'rust').translate(0, .022, 0)], .36, .02); add(T.bread(rnd), .24, .14, 0, .012); add(T.bag(0xdedad0, .9, rnd), -.95, .45); add(T.bag(0x3a5a78, 1.05, rnd), -1.05, -.05); add(T.crate(), -1.35, -.5, 1); add(T.bedding(rnd), 1.55, -.5, -.7);
    } else if (def.things === 'wall') {
      const back = wall * .3; if (def.who.some(w => w.seat === 'sleep')) add(T.cardboard(1.0, 2.1, rnd), -1.0, .05, PI / 2);
      add(T.bag(0x222226, 1.05, rnd), 2.0, back); add(T.bag(0xd8d0c0, .8, rnd), 2.35, back * .5); add(T.bedding(rnd), def.fire ? -1.75 : .35, back * .7, wall > 0 ? PI : 0); if (def.fire) { add(T.glassTea(), .55, -wall * .28); add(T.teapot(), -.2, -wall * .3, 1); }
    } else { add(T.crate(), -.7, .1, .3); add(T.teapot(), -.72, .1, 1, .46); add(T.bag(0x2a2a30, 1.1, rnd), .95, .2); add(T.cardboard(.7, 1.0, rnd), -.3, 0, PI / 2); add(T.sack(.95, rnd), 1.45, .15, 1); }
    if (def.fire) { add(T.tinFire(), def.fire[0], def.fire[1]); const [fg, tick] = T.flames(); fg.position.set(def.fire[0], 0, def.fire[1]); site.group.add(fg); site.fire = tick; }
    if (def.things === 'cat') { const c = T.cat(), body = new THREE.Mesh(c.body, M.solid), tail = new THREE.Mesh(c.tail, M.solid), cg = new THREE.Group(); cg.add(body, tail); cg.position.set(.42, 0, -.02); cg.rotation.y = -PI / 2 + .25; site.group.add(cg); site.cat = { g: cg, tail, x: x + .42, z: z - .02 }; }
    const mesh = new THREE.Mesh(T.merge(g), M.solid); mesh.receiveShadow = true; mesh.name = 'cast-things-' + def.id; site.mesh = mesh; site.group.add(mesh);
    site.group.position.set(x, y, z); root.add(site.group); sites.push(site);
    // ---- the blankets, shaped on the sleeper as he lies
    for (const h of site.people) if (h.seat === 'sleep') {
      const p = h.p, at = n => { const v = p.joint(n, new THREE.Vector3()); return [v.x - x, v.y - y, v.z - z]; }, cap = (a, b, rad) => [...at(a), ...at(b), rad];
      const caps = [cap('spine01', 'spine05', .19), cap('spine05', 'root', .2), cap('clavicle.L', 'upperarm01.L', .09), cap('clavicle.R', 'upperarm01.R', .09), cap('upperarm01.L', 'wrist.L', .08), cap('upperarm01.R', 'wrist.R', .08)];
      for (const S of 'LR') caps.push(cap('upperleg01.' + S, 'lowerleg01.' + S, .11), cap('lowerleg01.' + S, 'foot.' + S, .085), cap('foot.' + S, 'toe2-1.' + S, .085));
      const chest = at('spine02'), feet = at('foot.L'), dx = feet[0] - chest[0], dz = feet[2] - chest[2], L = hypot(dx, dz) || 1, a = atan2(dx, dz), c = cos(a), s = sin(a);
      // work in the body's own frame: +z runs from the chest to the feet
      const turn = (px, pz) => [(px - chest[0]) * c - (pz - chest[2]) * s, (px - chest[0]) * s + (pz - chest[2]) * c];
      const local = caps.map(([ax, ay, az, bx, by, bz, r]) => { const A = turn(ax, az), B = turn(bx, bz); return [A[0], ay, A[1], B[0], by, B[1], r]; });
      h.blanket = new THREE.Mesh(T.blanket(local, [-.55, .55, -.06, L + .3], h.p.kind === 'homeless1' ? 'check' : 'wool', h.p.kind === 'homeless1' ? 0x9a8878 : 0x8a8478, rnd).rotateY(a).translate(chest[0], 0, chest[2]), M.solid);
      h.blanket.receiveShadow = true; site.group.add(h.blanket);
      const hips = at('root'); solids.add(x + hips[0], z + hips[2], .42, 1.0, y - .2, y + .65, a);
    }
    for (const h of site.people) { const sh = new THREE.Mesh(new THREE.PlaneGeometry(h.seat === 'sleep' ? 1.0 : 1.05, h.seat === 'sleep' ? 2.2 : 1.05).rotateX(-PI / 2), M.shade); if (h.seat === 'sleep') { const v = h.p.joint('root', new THREE.Vector3()); sh.position.set(v.x - x, .03, v.z - z); sh.rotation.y = h.yaw; } else sh.position.set(h.dx, .03, h.dz); h.shadow = sh; site.group.add(sh); }
  }

  // ---------------------------------------------------------------- what he can do with them
  const Q = () => ctx.mods.find(m => m.Q)?.Q;
  const money = () => { const q = Q(); if (!q) return wallet.money; if (!Number.isFinite(q.mem.money)) q.mem.money = 100; return q.mem.money; };
  const wallet = { money: 100, bag: [] };
  const spend = n => { const q = Q(); if (q) { q.mem.money = money() - n; q.save(); } else wallet.money -= n; };
  const bag = () => { const q = Q(); return (q ? q.mem.bag : wallet.bag) || []; };
  const info = id => GOODS.find(i => i.id === id);
  const foodIndex = () => bag().findIndex(id => { const i = info(id); return i && (i.use === 'eat' || i.use === 'drink'); });
  const tell = (a, b, s) => Q()?.say(a, b, s);
  let clock = 0, menu = null, tea = null, glass = null;

  const sitting = h => h.seat === 'ground' ? 'ground' : h.seat === 'crate' ? 'crate' : h.seat === 'sleep' ? 'ground' : 'stand';
  const THANK = { ground: 'gthank', crate: 'sitthank', stand: 'thank' }, EAT = { ground: 'eat', crate: 'siteat', stand: 'standdrink' }, DRINK = { ground: 'drink', crate: 'sittea', stand: 'standdrink' };
  function wake(h) { if (h.seat !== 'sleep' || h.awake) return; h.awake = true; h.blanket.visible = false; h.p.y = h.site.y; h.p.play('sitlook', { fade: .9 }); }
  function settle(h) { h.state = 'rest'; h.t = 0; h.p.hold(h.w.prop || null); if (h.awake) { h.awake = false; h.blanket.visible = true; h.p.y = h.site.y - .045; } h.p.play(h.w.base[0], { fade: .7 }); }
  function say(h, pair, s = 3) { h.p.say(pair[0], pair[1], s); h.saidAt = clock; }
  /** give money or food; true if it was given */
  function give(h, what) {
    if (h.state !== 'rest' && h.state !== 'up') return false;
    let food = null;
    if (what === 'food') { const i = foodIndex(); if (i < 0) return false; food = info(bag()[i]); bag().splice(i, 1); Q()?.save(); }
    else { if (money() < what) { tell('Not enough money', `You have ${money()} pounds`, 2); return false; } spend(what); }
    wake(h); h.state = 'take'; h.t = 0; h.food = food; h.given++; h.p.hold(food ? (food.use === 'drink' ? 'bottle' : 'sandwich') : 'money');
    h.p.play(THANK[sitting(h)], { fade: .35 }); say(h, pick(THANKS[food ? 'food' : 'money'], rnd), 3.4);
    globalThis.KH_REP?.add('', food ? 3 : what >= 20 ? 3 : 2, `You looked after ${h.name.split('·').pop().trim()}`);
    tell(food ? `You gave ${food.name}` : `You gave ${what} pounds`, `${money()} pounds left`, 2.2);
    st.yaw = atan2(h.p.x - st.x, h.p.z - st.z);
    return true;
  }
  // ---- tea: he takes the free crate by the fire, or sits down beside them
  custom.casttea = { free: true, ghost: true, step() { st.vx = st.vz = st.vy = 0; st.an = st.roll = 0; return CLIPS.sittea.f((clock / CLIPS.sittea.dur) % 1, 1); } };
  function sit(h) {
    const seat = h.site.guest; if (!seat || st.riding) return false;
    tea = { h, t: 0, line: 0, back: [st.x, st.z] }; st.x = seat.x; st.z = seat.z; st.yaw = seat.yaw; st.base = h.site.y; st.y = 0; st.vx = st.vz = 0; ctx.go('casttea', .35);
    if (!glass) { glass = new THREE.Mesh(T.merge(T.glassTea()), M.solid); S.add(glass); } glass.visible = true; return true;
  }
  function stand() { if (!tea) return; const t = tea; tea = null; if (glass) glass.visible = false; if (st.mode === 'casttea') { st.x = t.back[0]; st.z = t.back[1]; ctx.go('ground', .3); } ui.hide(); }

  const near = () => { let best = null, bd = 2.3; if (st.riding || st.mode !== 'ground' && st.mode !== 'fight' && !custom[st.mode]?.free || st.mode === 'casttea') return null; for (const h of people) { if (!h.p.vis) continue; const d = hypot(h.p.x - st.x, h.p.z - st.z); if (d < bd && abs(st.base + st.y - h.site.y) < 1) { bd = d; best = h; } } return best; };
  let hint = null;
  function panel() {
    if (tea) { ui.show('Tea with ' + tea.h.name, [['KeyG', 'G', 'Stand up', d => d && stand()]]); return true; }
    const h = near(); hint = h; if (!h) { menu = null; return false; }
    if (menu !== h) { menu = null; ui.show(h.name, [['KeyG', 'G', h.seat === 'sleep' ? 'Leave something for him' : 'Greet and help', d => { if (d) { menu = h; say(h, pick(THANKS.look, rnd)); if (h.seat === 'sleep') h.p.bubble && (h.p.sayT = 0); } }]]); return true; }
    const fi = foodIndex(), items = [5, 10, 20].map((n, i) => ['Digit' + (i + 1), String(i + 1), `Give ${n} pounds`, d => { if (d && give(h, n)) menu = null; }]);
    if (fi >= 0) items.push(['Digit4', '4', 'Give ' + info(bag()[fi]).name, d => { if (d && give(h, 'food')) menu = null; }]);
    if (h.site.guest) items.push(['Digit5', '5', 'Sit down for tea', d => { if (d && sit(h)) menu = null; }]);
    items.push(['KeyG', 'G', 'Not now', d => d && (menu = null)]);
    ui.show(`${h.name} · you have ${money()} pounds`, items); return true;
  }

  
  let struck = false;
  function update(dt) {
    clock += dt;
    const hy = st.base + st.y, striking = st.mode === 'special' || st.mode === 'fight' && !st.done && st.t < .8, blow = striking && !struck; struck = striking;
    for (const site of sites) {
      const d = hypot(site.x - st.x, site.z - st.z); site.group.visible = d < 90; if (d > 90) continue;
      if (site.fire) site.fire(clock + site.x);
      if (site.cat) { site.cat.tail.rotation.y = .12 * sin(clock * 1.7) * max(0, sin(clock * .43)); site.cat.g.rotation.y = -PI / 2 + .25 + (hypot(site.cat.x - st.x, site.cat.z - st.z) < 3 ? .5 : 0); }
    }
    for (const h of people) {
      const p = h.p, d = hypot(p.x - st.x, p.z - st.z); if (d > 60) { p.gaze = null; continue; }
      h.t += dt; const level = abs(hy - h.site.y) < 2;
      // a blow close by: they shield themselves. Nothing comes of it, for them or for him.
      if (blow && level && d < 2.1 && h.state !== 'duck') { wake(h); h.state = 'duck'; h.t = 0; menu = null; p.play(h.seat === 'ground' || h.seat === 'sleep' ? 'flinch' : 'duck', { fade: .12 }); if (clock - h.saidAt > 4) say(h, pick(THANKS.hit, rnd), 2.4); }
      if (h.state === 'duck') { if (h.t > 2.4) settle(h); }
      else if (h.state === 'take') { if (h.t > 2.7) { if (h.food) { h.state = 'eat'; h.t = 0; p.play((h.food.use === 'drink' ? DRINK : EAT)[sitting(h)], { fade: .5 }); } else { h.state = 'eat'; h.t = 7; p.hold(h.w.prop || null); p.play(sitting(h) === 'ground' ? 'sitlook' : h.w.base[0], { fade: .5 }); } } }
      else if (h.state === 'eat') { if (h.t > 12) settle(h); }
      else {
        // rest and look up
        const notice = level && d < (h.seat === 'sleep' ? 0 : 6);
        if (notice !== h.noticed) { h.noticed = notice; if (h.seat === 'ground') { if (notice) p.play('sitlook', { fade: .7 }); else p.play(h.w.base[h.bi % h.w.base.length], { fade: .7 }); } if (notice && d > 2.5 && clock - h.saidAt > 40 && h.site.people[0] === h) say(h, pick(THANKS.look, rnd), 2.6); }
        if (!notice && h.t > 7) { h.t = rnd() * 2; h.bi++; if (h.w.base.length > 1) p.play(h.w.base[h.bi % h.w.base.length], { fade: .8 }); }
      }
      p.gaze = h.seat === 'sleep' && !h.awake ? null : level && d < 7 ? { x: st.x, y: hy + 1.5, z: st.z } : null;
      if (h.shadow && h.seat === 'sleep') h.shadow.visible = true;
    }
    if (tea) {
      tea.t += dt; const moving = abs(st.stick?.[0] || 0) + abs(st.stick?.[1] || 0) > .3;
      if (st.mode !== 'casttea') { tea = null; glass.visible = false; }
      else if (tea.t > 1.2 && moving) stand();
      else { if (tea.t > 1.5 + tea.line * 5 && tea.line < 4) { const who = tea.h.site.people[tea.line % tea.h.site.people.length]; say(who, THANKS.tea[tea.line], 4.2); tea.line++; } if (tea.t > 24) stand(); }
      if (tea && glass) { const b = ctx.hero.bone['finger3-1.R'] || ctx.hero.bone['wrist.R']; ctx.actor.updateMatrixWorld(true); b.getWorldPosition(glass.position); glass.position.y -= .045; }
    }
  }
  return { update, panel, people, sites, give, sit, stand, near, reset() { stand(); menu = null; for (const h of people) settle(h); }, get tea() { return !!tea; }, money };
}
