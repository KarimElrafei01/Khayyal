// Al Maw2af alive: vans arrive, unload, take their turn, fill up and go; the boss runs it; drivers quarrel; he can step in and lend a hand.
// ?town&mods=...,mawqaf   &fight=now (a quarrel as soon as he is there)   &end=kiss|send|drive (how it ends)
import * as THREE from 'three';

// the town files of the city in use (game.js sets KH_TOWN before the mods load). Never a second copy from another folder.
const Q = new URLSearchParams(location.search);
const TOWN = globalThis.KH_TOWN, town = n => import(`../${TOWN}/${n}.js`);
// on only where that town has everything the living station needs; otherwise it stays as it is
let MAWQAF, ON = false;
if (TOWN) try {
  const [shared, clips, net, plan] = await Promise.all(['mawqaf-shared', 'mawqaf-clips', 'cars-net', 'plan', 'cast', 'cast-clips', 'compound-kit'].map(town));
  if (clips.addLifeClips && shared.MQ_LIVE) {   // before the city is built: the parked vans of the bays are ours to drive, and the crowd learns the station's poses
    ON = true; MAWQAF = plan.MAWQAF; shared.MQ_LIVE.life = true; clips.addLifeClips();
    for (let i = net.parked.length - 1; i >= 0; i--) if (net.parked[i].bay) net.parked.splice(i, 1);
  }
} catch (e) { console.warn('mahatta: off, ' + e.message); }

// a fault here must never stop the game from loading
export async function init(ctx) { try { return await start(ctx); } catch (e) { console.error('mahatta: ' + e.stack); return {}; } }
async function start(ctx) {
  const { city, st, S, cam } = ctx, station = city?.parts?.street?.mawqaf;
  if (!ON || !station?.life || !city.parts.cars || !city.parts.people) return {};
  const [{ makeSim }, { makeVans }, { makeViews }, { makeUI }, { heroPoses }, { solids }, { inVan, toWorld }] = await Promise.all([import('./mahatta/sim.js'), import('./mahatta/vans.js'), import('./mahatta/folk.js'), import('./mahatta/ui.js'), import('./mahatta/hero.js'), town('compound-kit'), import('./mahatta/drive.js')]);
  const group = new THREE.Group(); group.name = 'maw2af'; S.add(group);
  const t0 = performance.now(), cars = city.parts.cars, people = city.parts.people, ui = makeUI(cam);
  const vans = makeVans(group, cars, people.assets), views = await makeViews(group, people.assets, Math.random);
  views.setCrowd(people.crowd);
  const R = city.parts.street, P = new THREE.Vector3(), quests = () => ctx.mods.find(m => m.Q)?.Q;
  // the station's own walls, stands and posts, for the people's way finding
  const boxes = (city.boxes || []).filter(b => b.x1 > -64 && b.x0 < -5 && b.z1 > 88 && b.z0 < 137 && b.y0 < 1.7 && b.y1 > .2).map(b => [b.x0, b.x1, b.z0, b.z1]);
  const hero = { x: 0, y: 0, z: 0, yaw: 0, base: 0 };
  let cityNear = [], cityT = 0;
  const W = {
    hero, boxes, rnd: Math.random,
    sees: (x, z) => { P.set(x, 1, z).project(cam); return P.z < 1 && Math.abs(P.x) < 1.15 && Math.abs(P.y) < 1.3 && Math.hypot(x - cam.position.x, z - cam.position.z) < 110; },
    say: (who, ar, en, secs, at) => ui.say(who, ar, en, secs, at === hero ? st : at),
    pay: (n, why) => { const q = quests(); if (q) { q.mem.money = (Number.isFinite(q.mem.money) ? q.mem.money : 100) + n; q.save?.(); } money = { n, t: 3.5, total: q?.mem.money }; },
    city: () => cityNear,
    cars: () => cars.dynamic.filter(d => d.h > 0 && Math.abs(d.y || 0) < 2.5 && d.x > -75 && d.x < 8 && d.z > 20 && d.z < 200),
    emit: (n, o) => { if (n === 'mawqafHero') { const q = quests(); if (q) { q.mem.mawqafHero = 1; q.save?.(); } } if (n === 'heroCall') poses.call(); if (n === 'tied') cord(o.a); if (n === 'untie') cord(null); if (n === 'fightEnd') { if (o.how !== 'send') cord(null); } events.push([sim.t, n, o]); if (events.length > 100) events.shift(); },
  };
  let money = null; const events = [];
  const sim = makeSim(W, station.life, { now: Q.get('fight') === 'now', end: Q.get('end'), jobs: Q.has('jobs') });
  const poses = heroPoses(ctx, sim), F = sim.folk;

  // ---------- he cannot walk through the vans, and can stand on them
  const solid = solids(city), bodies = new Map(), floor0 = city.floor;
  city.floor = function (x, z, y) { let h = floor0.call(city, x, z, y); if (x > -70 && x < 0 && z > 85 && z < 140) for (const v of sim.vans) if (y !== undefined && y >= v.spec.h - .45 && v.spec.h > h && inVan(v, v.type, x, z, .05)) h = v.spec.h; return h; };
  const moveBodies = () => { for (const v of sim.vans) { let b = bodies.get(v); if (!b) bodies.set(v, b = solid.add(v.x, v.z, v.spec.hx, v.spec.hz, 0, v.spec.h - .02, v.yaw)); b.x = v.x; b.z = v.z; b.yaw = v.yaw; b.on = true; } for (const [v, b] of bodies) if (!sim.vans.includes(v)) { b.on = false; b.x = 1e5; bodies.delete(v); solid.list.splice(solid.list.indexOf(b), 1); } };
  // the city's traffic sees each of our vans on the road as three moving rounds (as station-wash.js does); put far away when off it
  const points = [];
  const roadPoints = () => { let n = 0; for (const v of sim.vans) if (v.path && (v.x > -9.2 || v.x < -60.2)) for (const k of [-1, 0, 1]) { const p = points[n] ||= { x: 0, z: 0, y: 0, r: 1, vx: 0, vz: 0 }, sn = Math.sin(v.yaw), cs = Math.cos(v.yaw), l = k * (v.spec.hz - .95), g = v.g || 1; p.x = v.x + sn * l; p.z = v.z + cs * l; p.r = v.spec.hx; p.vx = sn * v.v * g; p.vz = cs * v.v * g; if (!p.in) { p.in = true; cars.obstacles.push(p); } n++; }
    for (; n < points.length; n++) { points[n].x = points[n].z = 1e5; points[n].vx = points[n].vz = 0; } };
  const clearPoints = () => { for (const p of points) p.x = p.z = 1e5; };

  // ---------- the cable round one of the two
  const rope = new THREE.Group(); rope.visible = false; group.add(rope); let tied = null;
  { const m = new THREE.MeshStandardMaterial({ color: 0x9fe8ff, emissive: 0x3fb8d8, emissiveIntensity: .9, roughness: .4 });
    for (const [y, r] of [[1.28, .235], [1.16, .22], [1.04, .2]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, .012, 6, 28), m); t.rotation.x = Math.PI / 2 + (y - 1.16) * .5; t.position.y = y; t.scale.set(1.08, .82, 1); rope.add(t); } }
  const cord = a => { tied = a; };
  const prevClaim = ctx.claimR; ctx.claimR = () => { if (far) return prevClaim?.(); const a = sim.fights.tie(); if (a) return true; return prevClaim?.(); };
  ctx.on('boom', e => { if (!far) sim.fights.boom(e.x, e.z); });

  let far = false, acc = 0, greetT = 20, pushWas = false, lastG = false;
  const sync = () => { hero.x = st.x; hero.z = st.z; hero.base = st.base; hero.y = st.base + st.y; hero.yaw = st.yaw; };
  function step(dt) {
    sync();
    const d = Math.hypot(Math.max(MAWQAF.x0 - st.x, 0, st.x - MAWQAF.x1), Math.max(MAWQAF.z0 - st.z, 0, st.z - MAWQAF.z1));
    if (far !== d > 130) { far = d > 130; group.visible = !far; if (far) { ui.hide(); clearPoints(); } }
    if (far) return;
    if ((cityT -= dt) <= 0) { cityT = .25; cityNear = (people.list || []).filter(p => p.vis && p.x > -62 && p.x < -6 && p.z > 89 && p.z < 137); }
    acc = Math.min(acc + dt, .1); let n = 0;
    while (acc >= 1 / 60 && n++ < 6) { acc -= 1 / 60; sim.update(1 / 60); }
    ui.step(dt); moveBodies(); roadPoints(); if (money && (money.t -= dt) <= 0) money = null;
    if (sim.fights.now?.engaged && st.mode !== 'mqbreak') poses.between();
    if (sim.jobs.pushing && st.mode !== 'mqpush') poses.push();
    // afterwards the drivers know him
    if ((greetT -= dt) <= 0) { greetT = 2; if (quests()?.mem.mawqafHero) { const a = F.agents.find(a => a.kind === 'driver' && a.rest && Math.hypot(a.x - st.x, a.z - st.z) < 4 && !(a.greeted > sim.t)); if (a) { a.greeted = sim.t + 120; const g = [['إزيك يا بطل!', 'How are you, champion!'], ['تعالى يا ريس، الشاي علينا', 'Come, chief, tea is on us'], ['منور الموقف يا غالي', 'The station is brighter with you']][a.id % 3]; ui.say('driver', g[0], g[1], 2.8, a); } } }
    prompt();
  }
  function prompt() {
    const f = sim.fights, j = sim.jobs, m = j.meter(), b = f.beat();
    if (money) return ui.prompt({ key: '+' + money.n, en: 'EGP' + (money.total !== undefined ? ' · you have ' + money.total : ''), ar: 'جنيه' });
    if (b) return ui.prompt({ key: 'G', en: 'Hold as they lunge', ar: 'امسكهم', bar: b, note: 'calmed ' + b.calm + ' of 3 · move to step away' });
    if (f.canStep()) return ui.prompt({ key: 'G', en: 'Break it up' + (ctx.claimR ? '  ·  R ties one  ·  F stops them all' : ''), ar: 'فضّها' });
    if (j.offer) return ui.prompt({ key: 'G', en: 'Accept the job', ar: 'ماشي يا معلم' });
    if (m) return ui.prompt({ key: 'G', en: 'Shout for the van', ar: 'نادي على العربية', bar: m, note: m.hits + ' of ' + m.need });
    if (j.now?.kind === 'bring') { const near = j.now.lost.some(a => !a.gone && a.kind === 'lost' && !a.follow && Math.hypot(a.x - st.x, a.z - st.z) < 1.8); return ui.prompt(near ? { key: 'G', en: 'Come with me', ar: 'تعالى معايا' } : { key: 'JOB', en: 'Bring the lost riders to the loading van  ' + j.now.got + '/3', ar: 'هات الركاب' }); }
    if (j.now?.kind === 'push' && j.now.van) return ui.prompt(j.behind(j.now.van) ? { key: 'G', en: 'Hold to push', ar: 'زق', bar: { p: Math.min(1, j.now.pushed / 4.5), from: .96, to: 1 } } : { key: 'JOB', en: 'Get behind the stalled Suzuki', ar: 'السوزوكي وقفت' });
    if (j.canAsk()) return ui.prompt({ key: 'G', en: 'Ask the boss for work', ar: 'عندك شغل يا معلم؟' });
    ui.prompt(null);
  }
  function key(code, down) {
    if (code !== 'KeyG' || far) return false;
    sync();
    if (sim.fights.key(down)) return true;
    if (sim.jobs.key(down)) return true;
    return false;
  }
  ui.tap = down => key('KeyG', down);
  let hidden = false;
  function draw(dt) {
    if (far) return;
    group.visible = !hidden; if (hidden) { for (const a of F.agents) { const v = views.view(a); if (v && !v.cast) v.p.vis = false; } return; }
    views.sync(sim, { x: st.x, y: st.base + st.y, z: st.z }, Math.min(.05, dt || 1 / 60)); views.hands();
    vans.draw(sim.vans, cam, sim.t);
    ui.draw(st);
    rope.visible = !!tied && !tied.gone; if (rope.visible) { rope.position.set(tied.x, tied.y, tied.z); rope.rotation.y = tied.yaw; }
  }
  moveBodies(); views.sync(sim, hero, 0); vans.draw(sim.vans, cam, 0);
  const stats = { buildMs: Math.round(performance.now() - t0), boxes: boxes.length };
  window.KH_MAW2AF = { set hidden(h) { hidden = h; }, sim, vans, views, ui, events, stats, key, get far() { return far; }, group };
  return { step, draw, key, sim, stats,
    blur() { sim.fights.g = sim.jobs.g = false; },
    reset() { sim.fights.g = sim.jobs.g = false; if (sim.fights.now) sim.fights.now.engaged = false; ui.hide(); } };
}
