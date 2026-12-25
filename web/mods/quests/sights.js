// A reason to visit each neighbourhood: a landmark to climb with a viewpoint (G), five paper kites to find, a small map (N), and the name of the place as you walk into it.
// Saved in Q.mem.sights = { found: {zone: 1}, kites: [index], cable: 0..4, map: false to hide }.
import * as THREE from 'three';
import { zoneAt, LIGHT } from '../../town/plan.js';
import { HOODS, ORDER, VIEWS, KITES } from './sights/data.js';
import { makeKites } from './sights/kites.js';
import { makeMap } from './sights/map.js';
import { makeTour, SECONDS } from './sights/tour.js';
import { makeTests } from './sights/tests.js';

const REACH = 1.5; // metres from his chest to the middle of a kite

export async function make(ctx, Q) {
  const { S, cam, st, city, view, actor, custom, TEST } = ctx;
  const M = () => { const m = Q.mem.sights ||= {}; m.found ||= {}; m.kites = Array.isArray(m.kites) ? m.kites : []; m.cable |= 0; return m; };

  // ---- the kites: resolve lamp ties, and the place each one takes when all twenty fly from the monument
  const lamps = city.parts.street?.lampPositions || [];
  const list = KITES.map((k, i) => {
    let tie = k.t, at = k.k;
    if (k.lamp) { let best = null, d = 1e9; for (const p of lamps) { const e = Math.hypot(p.x - k.lamp[0], p.z - k.lamp[1]); if (e < d && p.y > 4.5) { d = e; best = p; } } if (best) { tie = [best.x, best.y - .15, best.z]; at = [best.x, Math.min(k.k[1], best.y - 2.2), best.z]; } else tie = [k.k[0], k.k[1] + 1.5, k.k[2]]; }
    const a = i * 2.399, r = 4 + 11 * Math.sqrt((i + .5) / 20), tie2 = [41, 11.9, -98.75], k2 = [41 + Math.cos(a) * r, 17 + (i % 5) * 2.3 + Math.sin(a * 2) * 1.2, -98.75 + Math.sin(a) * r * .6];
    return { ...k, id: i, k: at, tie, k2, tie2, yaw: k.yaw };
  });
  const kites = makeKites(S, list, LIGHT.sun), gone = kites.U.uGone.value;
  const have = new Set(), count = zone => list.reduce((n, k) => n + (k.zone === zone && have.has(k.id) ? 1 : 0), 0);
  const earned = n => count(ORDER[n - 1]) === 5;

  // ---- the hero's cable colour (cables/fx.js has no hook, so the ribbons' vertex colours are rewritten; ctx.cableColor is used if it ever exists)
  const ORIGINAL = [0x7fffe6, 0x1090ff], A = new THREE.Color(), B = new THREE.Color(), T = new THREE.Color();
  let painted = -1;
  function paint(n) {
    const [a, b] = n ? HOODS[ORDER[n - 1]].colors : ORIGINAL; painted = n;
    if (ctx.cableColor) return ctx.cableColor(a, b);
    A.setHex(a); B.setHex(b);
    for (const o of S.children) { const col = o.isMesh && !o.frustumCulled && (o.renderOrder === 4 || o.renderOrder === 5) && o.geometry.attributes.color; if (!col || col.count !== 72) continue;
      for (let i = 0; i < 36; i++) { T.copy(A).lerp(B, i / 35); col.setXYZ(i * 2, T.r, T.g, T.b); col.setXYZ(i * 2 + 1, T.r, T.g, T.b); } col.needsUpdate = true; }
  }

  // ---- texts: the place's name, in the middle of the flight and on first walking into it
  const css = document.createElement('style'); css.textContent = `#qsv,#qsz{position:fixed;left:50%;transform:translateX(-50%);text-align:center;pointer-events:none;opacity:0;transition:opacity .7s;text-shadow:0 2px 16px #000d,0 0 4px #000b;z-index:1;white-space:nowrap}
#qsv{bottom:21%}#qsz{top:8%}#qsv b{display:block;font-size:42px;font-weight:750;line-height:1.15}#qsz b{display:block;font-size:30px;font-weight:700;line-height:1.2}
#qsv i,#qsz i{display:block;font-style:normal;color:var(--mint,#7fffe6);font-size:32px;line-height:1.45;font-family:"Geeza Pro","Noto Naskh Arabic",serif}#qsz i{font-size:24px}#qsv span{display:block;font-size:12px;opacity:.7;margin-top:6px}#qsv.on,#qsz.on{opacity:1}
@media (max-width:700px){#qsv b{font-size:28px}#qsz b{font-size:22px}}`; document.head.append(css);
  const card = (id, hint) => { const d = document.createElement('div'); d.id = id; d.setAttribute('role', 'status'); const b = document.createElement('b'), i = document.createElement('i'); i.lang = 'ar'; i.dir = 'rtl'; d.append(b, i); if (hint) { const s = document.createElement('span'); s.textContent = hint; d.append(s); } document.body.append(d); return { d, set(zone) { b.textContent = HOODS[zone].name; i.textContent = HOODS[zone].ar; d.classList.add('on'); }, hide() { d.classList.remove('on'); } }; };
  const big = card('qsv', 'Press any key to skip'), small = card('qsz');
  // the newer places have names too, but no viewpoints or kites yet
  const wider = city?.PLAY?.x0 < -300, placeAt = (x, z) => !wider ? zoneAt(x, z) : city.deckAt?.(x, z) != null && st.base > 2 ? 'october' : x > 181 && x < 299 && z > 30 && z < 56 ? 'tunnel' : x < -300 ? 'west' : x > 181 ? 'newer' : x > 164 ? 'brick' : zoneAt(x, z);
  const seen = new Set([zoneAt(st.x, st.z)]); let zone = zoneAt(st.x, st.z), zoneT = 0, smallT = 0;

  // ---- viewpoints and the flight
  const tour = makeTour(ctx); let fly = null;
  custom.sightview = { free: true, step() { st.vx = st.vz = st.vy = 0; st.an = st.roll = 0; return st.cur; } };
  const skip = e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat && fly && fly.t > .25) land(true); };
  function start(v) {
    if (fly || Q.now || !['ground', 'crouch', 'knee'].includes(st.mode)) return;
    const h = HOODS[v.zone]; Q.begin({ id: 'view-' + v.zone, title: h.name, quit: () => end() });
    st.yaw = v.yaw; st.vx = st.vz = 0; ctx.go('sightview', .25);
    tour.plan(v); fly = { v, t: 0 }; big.set(v.zone); small.hide(); smallT = 0; seen.add(v.zone);
    if (!TEST) { addEventListener('keydown', skip, true); addEventListener('pointerdown', skip, true); }
  }
  function end() {
    if (!fly) return; const v = fly.v; fly = null; big.hide(); removeEventListener('keydown', skip, true); removeEventListener('pointerdown', skip, true);
    if (st.mode === 'sightview') ctx.go('ground', .2);
    // leave the camera behind him, facing the view
    view.yaw = v.yaw + Math.PI; view.orb = 0;
  }
  function land() {
    if (!fly) return; const z = fly.v.zone, m = M(), fresh = !m.found[z]; m.found[z] = 1; Q.save(); end();
    const n = Object.keys(m.found).length;
    Q.stop('won', { title: fresh ? 'Found: ' + HOODS[z].name : HOODS[z].name, text: n + ' of 4 viewpoints' });
  }
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.2, 'rgba(160,255,235,.8)'); r.addColorStop(1, 'rgba(0,80,120,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const places = VIEWS.map(v => {
    const h = HOODS[v.zone], p = Q.place({ id: 'view-' + v.zone, title: 'Viewpoint', text: 'Look out over ' + h.short + ' from ' + v.what + '.', action: 'Look', x: v.at[0], y: v.at[1], z: v.at[2], start: () => start(v) });
    p.sight = true; p.b.ring.scale.setScalar(.5); p.b.g.children[0].visible = false; // no column, only the ring and a small light
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x9fffe9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })); glow.position.y = 1.45; p.b.g.add(glow); p.glow = glow;
    return p;
  });

  // ---- kites
  const pos = new THREE.Vector3(); let time = 0, nearest = Infinity;
  const flock = on => { kites.U.uFlock.value = on ? 1 : 0; for (const k of list) gone[k.id] = on ? 0 : have.has(k.id) ? 1 : 0; };
  function collect(k) {
    have.add(k.id); gone[k.id] = .001; const m = M(); if (!m.kites.includes(k.id)) m.kites.push(k.id); Q.save();
    pos.set(k.k[0], k.k[1], k.k[2]); ctx.burst(pos, 34, 4.5);
    const n = count(k.zone), h = HOODS[k.zone];
    if (have.size === list.length) { Q.say('All 20 kites found!', 'They fly again, together, over the square', 6); allT = 2.2; }
    else if (n === 5) Q.say('All 5 kites in ' + h.short + '!', 'New cable colour, ' + h.colorName + ': press ' + (ORDER.indexOf(k.zone) + 1), 6);
    else Q.say(n + ' of 5 kites in ' + h.short, have.size + ' of 20 in the city', 2.6);
    ctx.emit('kite', { id: k.id, zone: k.zone, n, all: have.size });
  }
  let loaded = false, allT = 0;
  function load() { loaded = true; const m = M(); have.clear(); for (const i of m.kites) if (list[i]) have.add(i); flock(have.size === list.length); map.show = m.map !== false; paint(m.cable && earned(m.cable) ? m.cable : 0); }

  const map = makeMap(ctx), found = [], mapState = { places: Q.places, views: found, target: null, kite: Infinity, time: 0 };
  // Q has no getter for the current target, so it is noted on the way through
  const target0 = Q.target; Q.target = p => { mapState.target = p; target0(p); };

  const api = {
    step(dt) {
      if (!loaded) load();
      const y = st.base + st.y + 1; nearest = Infinity;
      for (const k of list) {
        const i = k.id;
        if (have.has(i)) { if (gone[i] > 0 && gone[i] < 1 && !kites.U.uFlock.value) gone[i] = Math.min(1, gone[i] + dt / .7); continue; }
        const dx = st.x - k.k[0], dz = st.z - k.k[2], d2 = dx * dx + dz * dz; if (d2 < nearest) nearest = d2;
        if (d2 < REACH * REACH && !fly && Math.hypot(dx, y - k.k[1], dz) < REACH) collect(k);
      }
      nearest = Math.sqrt(nearest);
      if (allT > 0) { allT -= dt; if (allT <= 0) flock(true); }
      const z = placeAt(st.x, st.z); if (z !== zone) { zone = z; zoneT = 0; } else if (!seen.has(z)) { zoneT += dt; if (zoneT > .5 && !Q.now) { seen.add(z); small.set(z); smallT = 2.8; } }
      if (smallT > 0) { smallT -= dt; if (smallT <= 0 || Q.now) { small.hide(); smallT = 0; } }
      if (fly) { fly.t += dt; if (fly.t >= SECONDS) land(); }
    },
    draw(dt, snap) {
      if (!loaded) load();
      time += dt || 0; kites.draw(time, cam);
      if (painted !== M().cable && (M().cable === 0 || earned(M().cable))) paint(M().cable);
      for (const p of places) { const d = Math.hypot(cam.position.x - p.x, cam.position.y - p.y, cam.position.z - p.z); p.glow.scale.setScalar(Math.max(.45, Math.min(2.6, d * .014)) * (1 + .12 * Math.sin(time * 2.4))); }
      if (fly) { actor.visible = true; tour.apply(fly.t); }
      found.length = 0; const m = M(); for (const v of VIEWS) if (m.found[v.zone]) found.push(v);
      mapState.kite = nearest; mapState.time = time; if (!Q.now) mapState.target = null; map.draw(dt || 0, mapState);
    },
    key(code, down) {
      if (!down) return false;
      if (fly) { if (fly.t > .25) land(true); return true; }
      if (code === 'KeyN') { const m = M(); map.show = !map.show; m.map = map.show; Q.save(); return true; }
      const n = /^Digit([1-4])$/.exec(code)?.[1] | 0;
      if (n) { if (!earned(n)) return false; const m = M(); m.cable = m.cable === n ? 0 : n; Q.save(); paint(m.cable); Q.say(m.cable ? 'Cable: ' + HOODS[ORDER[n - 1]].colorName : 'Cable: original', '', 1.4); return true; }
      return false;
    },
    reset() { end(); small.hide(); smallT = 0; allT = 0; },
    blur() { }
  };
  api.tests = makeTests(ctx, Q, { api, list, places, kites, tour, map, have, gone, start, land, flock, paint, earned, count, M, big, small, get fly() { return fly; } });
  return api;
}
