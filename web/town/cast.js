// The cast: new characters with their own bodies (web/people-cast/, built by src/people-cast.py), drawn as the city's people are
// (people-render.js: instanced skinning from a bone texture) with their own poses (cast-clips.js).
//
//   const cast = await makeCast(scene, { rnd });            // scene: any Object3D at the origin
//   const p = cast.spawn('boss', { x, y, z, yaw, seed });   // y = the ground under his feet
//   p.x, p.y, p.z, p.yaw                                    // move him by writing these
//   p.play('argue1', { speed: 1, loop: true });             // names in p.clips (cast-clips.js; 'count money' etc. also accepted)
//   p.done          // true once a one-shot clip has finished;  p.dur('slap') = its length in seconds
//   p.say('يلا يا رجالة', 'Come on, lads', 2.5);            // a bubble over his head
//   p.hold('money' | 'notebook' | 'pen' | 'beads' | 'towel' | 'glass' | ... | null, 'R' | 'L');
//   p.gaze = { x, y, z } | null | undefined                 // what the head turns to (undefined: the hero when he is near)
//   cast.update(dt, hero)                                   // every step; hero = ctx.st or { x, y, z }
//   cast.remove(p)
// Walking speed: play('walk') moves the feet for p.speedOf('walk') m/s; pass speed = v / p.speedOf('walk') to match your own v.
// Only drawn and animated within 90 m.
import * as THREE from 'three';
import { makeCrowdMeshes, playClip, setClip, newPerson } from './people-render.js';
import { detailTexture, makeMaterials } from './people-shader.js';
import { applyTunnelShade } from './tunnel-shared.js';
import { bake, clipNames, clipDur, ALIAS, CLIPS } from './cast-clips.js';
import { propGeo, propMat, PROP_METAL } from './cast-props.js';
const { hypot, atan2, sin, cos, min, max, abs, floor, PI } = Math;
const wrap = a => atan2(sin(a), cos(a));
const BASE = '/web/people-cast/', FALLBACK = '/web/people/';

export const KINDS = ['boss', 'driver1', 'driver2', 'driver3', 'driver4', 'collector1', 'collector2', 'sayes1', 'sayes2', 'homeless1', 'homeless2', 'homeless3', 'homeless4', 'homeless5'];
// while a body is not built yet, one of the city's people stands in
const STAND_IN = { boss: 'man_gala2', driver1: 'man_shirt', driver2: 'man_tee', driver3: 'man_polo', driver4: 'man_jacket', collector1: 'man_tee', collector2: 'man_jacket', sayes1: 'man_shirt', sayes2: 'man_polo', homeless1: 'man_gala', homeless2: 'man_sweater', homeless3: 'man_jacket', homeless4: 'woman_older', homeless5: 'man_gala' };
// colours: [top, bottom, headwear, hair, shoes], grey hair 0..1, wear 0..1 (dust and fading)
const LOOK = {
  boss: { top: 0x6f7a86, bot: 0x2b2c31, head: 0xe9e4d6, hair: 0x17110c, grey: .35, wear: .25, h: 1.01, w: 1.04 },
  driver1: { top: 0x7a8fa6, bot: 0xc4cad6, hair: 0x16100c, grey: .05, wear: .5 },
  driver2: { top: 0x9a3b30, bot: 0xb8bfd0, hair: 0x130e0a, grey: 0, wear: .45 },
  driver3: { top: 0xb9ad8c, bot: 0x47464a, hair: 0x2a1d14, grey: .7, wear: .5 },
  driver4: { top: 0xc7c1b0, bot: 0x4a4d55, head: 0x33415c, hair: 0x18120d, grey: .2, wear: .55 },
  collector1: { top: 0x2f6f8f, bot: 0xaab2c4, hair: 0x120d09, grey: 0, wear: .4 },
  collector2: { top: 0x4b4f57, bot: 0x5a6888, head: 0x8c1f1a, hair: 0x3a2718, grey: 0, wear: .45 },
  sayes1: { top: 0x8a8f86, bot: 0x4f4b42, head: 0x2a3550, hair: 0x2a1d14, grey: .35, wear: .75 },
  sayes2: { top: 0x57708a, bot: 0x3c3a36, head: 0x6a2a22, hair: 0x35251a, grey: .1, wear: .6 },
  homeless1: { top: 0x665a48, bot: 0x45433e, head: 0x4a3a34, hair: 0x6a645e, grey: .55, wear: .85 },
  homeless2: { top: 0x4e574c, bot: 0x3d3b39, head: 0x2e3442, hair: 0x241a12, grey: .35, wear: .85 },
  homeless3: { top: 0x55585f, bot: 0x6b6a72, head: 0x6a3a30, hair: 0x3a2819, grey: 0, wear: .9 },
  homeless4: { top: 0x3a333c, bot: 0x2b2830, head: 0x5a4a52, hair: 0x4a423c, grey: .4, wear: .7 },
  homeless5: { top: 0x77705f, bot: 0x4a463e, head: 0x8d877a, hair: 0x7a746e, grey: .65, wear: .85 },
};
// what each always has about him: hand-held things he carries until told otherwise
const CARRY = { boss: { L: 'beads' } };

let ASSETS = null;
async function loadAtlas(url, srgb) {
  const r = await fetch(url); if (!r.ok) return null; const bmp = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const t = new THREE.Texture(bmp); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}
async function loadPack(base, bust) {
  const r = await fetch(base + 'people.json' + bust); if (!r.ok) return null; const j = await r.json();
  const [bin, a0, a1, a2, a3, n1] = await Promise.all([fetch(base + 'people.bin' + bust).then(r => r.arrayBuffer()), ...[0, 1, 2, 3].map(i => loadAtlas(base + `atlas${i}.webp` + bust, true)), loadAtlas(base + 'atlas1n.webp' + bust, false)]);
  return { j, bin, atlases: { a: [a0, a1, a2, a3], n1 } };
}
async function loadAll() {
  const q = new URLSearchParams(location.search), own = await loadPack(q.get('castdir') || BASE, q.has('nocache') ? '?' + Date.now() : ''), missing = KINDS.filter(k => !own?.j[k]), other = missing.length ? await loadPack(FALLBACK, '') : null;
  const detail = detailTexture(), made = {}; let bakeMs = 0;
  // one set of materials and one bone texture per body, made when the first of its kind appears
  const arch = kind => {
    if (made[kind]) return made[kind]; const t0 = performance.now();
    const src = own?.j[kind] ? own : other, e = src.j[src === own ? kind : STAND_IN[kind]], bk = bake(e), bi = n => e.bones.findIndex(b => b[0] === n);
    const { mat, depth, u } = makeMaterials({ bones: bk.tex, detail, atlases: src.atlases, e }); applyTunnelShade(mat);
    u.uHeadIdx.value.set(bi('neck01'), bi('neck02'), bi('neck03'), bi('head')); u.uPivot.value.set(...e.bones[bi('head')][2]);
    const bin = src.bin, geos = [e, e.lod].map(g => { const o = new THREE.InstancedBufferGeometry(), nv = g.nv;
      o.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bin, g.pos, nv * 3), 3));
      o.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(bin, g.nor, nv * 4), 4), 3, 0, true));
      o.setAttribute('aUV', new THREE.BufferAttribute(new Uint16Array(bin, g.uv, nv * 4), 4, true)); o.setAttribute('aSI', new THREE.BufferAttribute(new Uint8Array(bin, g.si, nv * 4), 4)); o.setAttribute('aSW', new THREE.BufferAttribute(new Uint8Array(bin, g.sw, nv * 4), 4, true));
      o.setIndex(new THREE.BufferAttribute(new Uint32Array(bin, g.idx, g.ni), 1)); o.instanceCount = 0; return o; });
    bakeMs += performance.now() - t0;
    return made[kind] = { name: kind, own: src === own, e, info: bk.info, rowBase: 0, bones: bk.tex, mat, depth, u, geos, tris: [e.ni / 3, e.lod.ni / 3] };
  };
  return { arch, made, get bakeMs() { return bakeMs; } };
}

function bubbles() {
  const css = document.createElement('style'); css.textContent = `#cast-say{position:fixed;inset:0;pointer-events:none;z-index:1;overflow:hidden}#cast-say>div{position:absolute;left:0;top:0;transform-origin:50% 100%;background:#0c1e2ae6;border:1px solid #7fffe644;border-radius:11px;padding:5px 12px 6px;text-align:center;color:#eafcff;font:12px system-ui,sans-serif;white-space:nowrap}
#cast-say i{display:block;font-style:normal;font-size:19px;line-height:1.45;color:#7fffe6;font-family:"Geeza Pro","Noto Naskh Arabic",serif}`;
  document.head.append(css); const d = document.createElement('div'); d.id = 'cast-say'; document.body.append(d); return d;
}
let BUBBLES = null;

export async function makeCast(scene, { rnd = Math.random } = {}) {
  ASSETS ||= loadAll(); const assets = await ASSETS;
  const group = new THREE.Group(); group.name = 'cast'; scene.add(group);
  BUBBLES ||= bubbles();
  // the camera of the last picture, for placing the speech bubbles
  let cam = null; const probe = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); probe.frustumCulled = false; probe.name = 'cast-probe'; probe.onBeforeRender = (r, s, c) => { if (c.isPerspectiveCamera) cam = c; }; group.add(probe);
  const list = [], crowds = {}, mat = propMat(), metal = PROP_METAL(), stats = { people: 0, visible: 0, ms: 0, tris: 0, get bakeMs() { return assets.bakeMs; } };
  const METAL = new Set(['whistle', 'coin', 'can']);
  const crowd = kind => crowds[kind] ||= (() => { const a = assets.arch(kind), mine = [], one = { archs: [a] }, m = makeCrowdMeshes(group, one, mine, { lodDist: 16, farDist: 90, own: true }); m.group.name = 'cast-' + kind; return { a, one, list: mine, meshes: m }; })();
  const V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1), M = new THREE.Matrix4(), PM = new THREE.Matrix4(), S = new THREE.Vector3();
  const boneM = (p, b, out) => { const data = p.pack.a.bones.image.data, width = p.pack.a.bones.image.width, n = p.n, f = p.info.loop ? p.fr % n : min(p.fr, n - 1), r = p.row + (floor(f + .5) % n), o = (r * width + b * 3) * 4; return out.set(data[o], data[o + 1], data[o + 2], data[o + 3], data[o + 4], data[o + 5], data[o + 6], data[o + 7], data[o + 8], data[o + 9], data[o + 10], data[o + 11], 0, 0, 0, 1); };
  // where a bone's rest point is now, in the world
  const jointAt = (p, name, out, lerpTo, t = 0) => { const e = p.pack.a.e, i = e.bones.findIndex(b => b[0] === name); out.set(...e.bones[i][2]); if (lerpTo) out.lerp(W.set(...e.bones[e.bones.findIndex(b => b[0] === lerpTo)][2]), t); boneM(p, i, M); PM.compose(V.set(p.x, p.y, p.z), Q.setFromAxisAngle(UP, p.yaw), S.set(p.sw, p.sh, p.sw)); return out.applyMatrix4(M).applyMatrix4(PM); };

  function spawn(kind, o = {}) {
    if (!KINDS.includes(kind)) throw new Error('cast: unknown kind ' + kind);
    const c = crowd(kind), L = LOOK[kind], R = o.seed !== undefined ? (() => { let s = (o.seed * 9301 + 49297) % 233280; return () => (s = (s * 9301 + 49297) % 233280) / 233280; })() : rnd;
    const col = (h, k = 1) => { const q = new THREE.Color(h ?? 0xffffff); return [q.r * k, q.g * k, q.b * k]; }, st = new Float32Array(24), k = .93 + R() * .12;
    st.set([...col(L.top, k), L.wear], 0); st.set([...col(L.bot, k), L.wear], 4); st.set([...col(L.head), R()], 8); st.set([1, 1, 1, 0], 12); st.set([...col(L.hair), L.grey], 16); st.set([...col(c.a.own && kind.startsWith('homeless') ? 0x9a9490 : 0xc8c2ba), L.wear], 20);
    const p = newPerson(c.one, 0, { st, sh: (L.h || 1) * (.985 + R() * .03), sw: (L.w || 1) * (.98 + R() * .04), kin: 'man', speed: 1, wide: false }, { x: o.x || 0, y: o.y || 0, z: o.z || 0, yaw: o.yaw || 0, vis: true, kind, rate: 1, gaze: undefined });
    p.pack = c; p.held = {}; p.hidden = false; p.done = false; p.clips = clipNames; p.blob = .9;
    p.play = (name, opt = {}) => {
      const n = ALIAS[name] || name; if (!CLIPS[n]) { console.warn('cast: no clip ' + name); return p; }
      const loop = opt.loop ?? CLIPS[n].loop !== 0; p.rate = opt.speed ?? 1;
      if (p.clip === n && loop && p.info.loop) return p;
      if (p.clip === n) setClip(c.one, p, n, opt.phase ?? 0); else playClip(c.one, p, n, opt.phase ?? (loop && CLIPS[n].n > 1 ? R() : 0), opt.fade ?? .25);
      p.info = { ...c.a.info[n], loop: loop ? 1 : 0 }; p.flags = loop ? 1 : 0; if (!loop) p.fr = (opt.phase ?? 0) * (p.n - 1); p.done = false; p.blob = CLIPS[n].hip ? 1.25 : .9; return p; };
    p.dur = name => clipDur(ALIAS[name] || name);
    p.speedOf = name => (c.a.info[ALIAS[name] || name]?.v || 1) * p.sw;
    p.say = (ar, en = '', seconds = 2.6) => { if (!p.bubble) { p.bubble = document.createElement('div'); const i = document.createElement('i'), s = document.createElement('span'); i.dir = 'rtl'; i.lang = 'ar'; p.bubble.append(i, s); BUBBLES.append(p.bubble); p.bubble.style.display = 'none'; } p.bubble.children[0].textContent = ar; p.bubble.children[1].textContent = en; p.sayT = seconds; p.said = ar; return p; };
    p.hold = (prop, hand = 'R') => { const h = p.held[hand]; if (h?.name === prop) return p; if (h) { group.remove(h.mesh); delete p.held[hand]; } if (!prop) return p; const g = propGeo(prop); if (!g) { console.warn('cast: no prop ' + prop); return p; }
      const mesh = new THREE.Mesh(g, METAL.has(prop) ? metal : mat); mesh.name = 'cast-' + prop; mesh.matrixAutoUpdate = false; mesh.castShadow = false; mesh.receiveShadow = true; mesh.visible = false; group.add(mesh); p.held[hand] = { name: prop, mesh }; return p; };
    p.joint = (name, out = new THREE.Vector3()) => jointAt(p, name, out);
    p.hand = (side = 'R', out = new THREE.Vector3()) => jointAt(p, 'wrist.' + side, out, 'finger3-1.' + side, .85);
    p.height = c.a.e.height;
    c.list.push(p); for (const r of c.meshes.recs) r.people.push(p); list.push(p); stats.people = list.length;
    p.play(o.clip || 'idle', { fade: 0 }); for (const hand in CARRY[kind]) p.hold(CARRY[kind][hand], hand);
    return p;
  }
  function remove(p) {
    const drop = a => { const i = a.indexOf(p); if (i >= 0) a.splice(i, 1); };
    drop(list); drop(p.pack.list); for (const r of p.pack.meshes.recs) drop(r.people); for (const h in p.held) group.remove(p.held[h].mesh); p.held = {}; p.bubble?.remove(); p.bubble = null; stats.people = list.length;
  }

  const P = new THREE.Vector3();
  function update(dt, hero) {
    const t0 = performance.now(), hx = hero ? hero.x : 0, hz = hero ? hero.z : 0, hy = hero ? (hero.base !== undefined ? hero.base + hero.y : hero.y || 0) : 0;
    let seen = 0; const nearKind = {};
    for (const p of list) {
      const d = hypot(p.x - hx, p.z - hz); p.vis = !p.hidden && d < 92; if (p.vis) { seen++; nearKind[p.kind] = true; }
      // clocks run even out of sight, so that a one-shot still finishes
      const c = p.info, k = dt * p.rate * c.n / c.dur;
      if (c.loop) p.fr = (p.fr + k + c.n * 1e3) % c.n; else { p.fr = max(0, min(c.n - 1, p.fr + k)); p.done = p.rate >= 0 ? p.fr >= c.n - 1.001 : p.fr <= 0; }
      if (p.bW > 0) p.bW = max(0, p.bW - dt / p.bFade);
      // the head turns to what he looks at
      let ty = 0, tp = 0; const lying = p.clip === 'sleep' || p.clip === 'lie' || p.clip === 'fall' || p.clip === 'getup';
      const g = p.gaze === undefined ? (d < 4.5 ? { x: hx, y: hy + 1.55, z: hz } : null) : p.gaze;
      if (g && !lying) { const a = wrap(atan2(g.x - p.x, g.z - p.z) - p.yaw), eye = p.y + (CLIPS[p.clip].hip ? .85 : p.pack.a.e.eyeY * p.sh); if (abs(a) < 2.2) { ty = max(-1.05, min(1.05, a)); tp = max(-.45, min(.35, -atan2((g.y ?? eye) - eye, hypot(g.x - p.x, g.z - p.z) || 1))); } }
      const e = min(1, dt * 5); p.hy += (ty - p.hy) * e; p.hp += (tp - p.hp) * e;
    }
    for (const n in crowds) crowds[n].meshes.group.visible = !!nearKind[n];
    // what is in their hands
    for (const p of list) for (const h in p.held) { const it = p.held[h]; it.mesh.visible = p.vis && hypot(p.x - hx, p.z - hz) < 40; if (!it.mesh.visible) continue;
      jointAt(p, 'wrist.' + h, P, 'finger3-1.' + h, it.name === 'whistle' ? 1.05 : .85); it.mesh.matrix.compose(P, Q.setFromAxisAngle(UP, p.yaw), ONE); it.mesh.matrixWorldNeedsUpdate = true; }
    // speech
    for (const p of list) { if (!p.bubble) continue; p.sayT -= dt; let show = p.sayT > 0 && p.vis && cam;
      if (show) { P.set(p.x, p.y + (CLIPS[p.clip].hip && p.clip !== 'fall' && p.clip !== 'getup' ? 1.15 : p.height * p.sh + .22), p.z); const dist = P.distanceTo(cam.position); P.project(cam); show = dist < 24 && P.z < 1 && abs(P.x) < 1.05 && abs(P.y) < 1.1;
        if (show) p.bubble.style.transform = `translate(${((P.x + 1) / 2 * innerWidth).toFixed(1)}px,${(max(.02, (1 - P.y) / 2) * innerHeight).toFixed(1)}px) translate(-50%,-100%) scale(${max(.6, min(1, 6 / dist)).toFixed(2)})`; }
      p.bubble.style.display = show ? '' : 'none'; }
    stats.visible = seen; stats.ms = stats.ms * .9 + (performance.now() - t0) * .1;
  }
  return { spawn, remove, update, kinds: KINDS, stats, group, list, clips: clipNames, joint: jointAt };
}
