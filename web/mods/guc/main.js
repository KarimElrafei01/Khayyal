// Loads the campus as he comes near, one zone a frame: walls and ground, the Sculta pieces (gazebos, hut, parasols, bean
// bags, fountain, the gate and its booth, the Platform's chairs, tables and parasols), the parked cars, the students, the lettering, the water and the glowing spot at the gate.
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeSpot } from '../quests/spot.js';
import { KIOSKS, SETS, CHAIRS } from './platform.js';
import { FENCE, BOOTHS, inGateway } from './plan.js';
import { Y, GATE, AREA, CIRCLE, PLATFORM, GARDEN, BLOCKS, HUT, FOUNT, ZONES, WALLS, GAZEBOS, UMBRELLAS, TABLES, BAGS, CARS, topOf, walls, insidePoly, Geo, Leaves } from './campus.js';

const TOWN = globalThis.KH_TOWN, DIR = new URL('../../parts/guc/', import.meta.url).href;
const { max, min, hypot, sin, cos, PI } = Math;
export const SPOT = { x: GATE.x, z: 68 };
// the walk-in rooms: the hollow ground floors of four D bars, doors facing south (he faces +z walking in)
export const DOORS = [['lobby', 'D7'], ['hall', 'D2'], ['lab1', 'D5'], ['lab2', 'D4']].map(([id, name]) => {
  const b = BLOCKS.find(b => b.name === name), xs = b.pts.map(p => p[0]), zs = b.pts.map(p => p[1]), box = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  return { id, x: b.door, z: box.z0, yaw: Math.PI, w: 3, h: 3.2, y: .15, ceil: 4.55, box };
});

export async function make(ctx) {
  const { S, R, st, cam, city } = ctx;
  if (!city.solid) return {};
  const col = (x0, x1, y0, y1, z0, z1) => city.solid((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y0, y1);
  // ---- what is solid is there from the start. A slanted footprint becomes boxes, a metre of depth at a time
  const WT = .35;
  const first = city.boxes.length;
  for (const b of BLOCKS) {
    if (b.door != null) { // hollow below: thin walls with the doorway left open, solid above
      const { box: r } = DOORS.find(d => d.box.x0 === Math.min(...b.pts.map(p => p[0])) && d.x === b.door), y = Y + 4.4;
      col(r.x0, b.door - 1.5, 0, y, r.z0, r.z0 + WT); col(b.door + 1.5, r.x1, 0, y, r.z0, r.z0 + WT); col(b.door - 1.5, b.door + 1.5, Y + 3.2, y, r.z0, r.z0 + WT);
      col(r.x0, r.x1, 0, y, r.z1 - WT, r.z1); col(r.x0, r.x0 + WT, 0, y, r.z0, r.z1); col(r.x1 - WT, r.x1, 0, y, r.z0, r.z1);
      col(r.x0, r.x1, y, topOf(b), r.z0, r.z1); continue;
    }
    const zs = b.pts.map(p => p[1]), top = topOf(b); let open = [];
    const flush = () => { for (const o of open) col(o.x0, o.x1, 0, top, o.z0, o.z1); open = []; };
    for (let z = Math.min(...zs), z1 = Math.max(...zs); z < z1 - .05; z += 1) {
      const zb = min(z + 1, z1), zm = (z + zb) / 2, xs = [];
      for (let i = 0, j = b.pts.length - 1; i < b.pts.length; j = i++) { const [ax, az] = b.pts[i], [bx, bz] = b.pts[j]; if ((az > zm) !== (bz > zm)) xs.push(ax + (bx - ax) * (zm - az) / (bz - az)); }
      xs.sort((p, q) => p - q); const next = [];
      for (let k = 0; k + 1 < xs.length; k += 2) { const same = open.find(o => !o.used && Math.abs(o.x0 - xs[k]) < .25 && Math.abs(o.x1 - xs[k + 1]) < .25); if (same) { same.used = true; same.z1 = zb; next.push(same); } else next.push({ x0: xs[k], x1: xs[k + 1], z0: z, z1: zb }); }
      for (const o of open) if (!next.includes(o)) col(o.x0, o.x1, 0, top, o.z0, o.z1);
      for (const o of next) o.used = false; open = next;
    }
    flush();
  }
  ctx.cableWorld?.add(city.boxes.slice(first)); // the cables grip the blocks as they do New Cairo's
  for (const [x0, x1, z0, z1] of WALLS) col(x0, x1, 0, Y + 2.9, z0, z1);
  for (const s of [-1, 1]) for (const [u, hw, hd, h] of [[4.6, .62, .88, 5.4], [8.8, .55, .78, 5.1], [11.2, .46, .66, 3.9], [5.4, .32, .66, 3.4]]) col(GATE.x + s * u - hw, GATE.x + s * u + hw, 0, Y + h, GATE.z - hd, GATE.z + hd);
  for (const s of [-1, 1]) for (const u of [3.94, 8.2]) col(GATE.x + s * u - .05, GATE.x + s * u + .05, 0, Y + 2.7, GATE.z + .85, GATE.z + 2.7); // the iron leaves
  for (const s of [-1, 1]) { col(GATE.x + s * 7.2 - 2, GATE.x + s * 7.2 + 2, Y + 5.1, Y + 6.66, GATE.z - .7, GATE.z + .7); col(GATE.x + s * 10.3 - 1, GATE.x + s * 10.3 + 1, Y + 3.9, Y + 5.07, GATE.z - .6, GATE.z + .6); }
  col(GATE.x - 1.25, GATE.x + 1.25, 0, Y + 3.45, GATE.z - .88, GATE.z + .9); col(GATE.x - .6, GATE.x + .6, 0, Y + 3.45, GATE.z + .9, GATE.z + 1.3); // the guard booth and its prow
  col(GATE.x - 5.25, GATE.x + 5.25, Y + 5.4, Y + 8.9, GATE.z - .75, GATE.z + .75);
  for (const g of GAZEBOS) { col(g.x - .55, g.x + .55, 0, Y + .8, g.z - .55, g.z + .55); for (let i = 0; i < 8; i++) { const x = g.x + cos(i * PI / 4) * 1.55, z = g.z + sin(i * PI / 4) * 1.55; col(x - .09, x + .09, 0, Y + 2.4, z - .09, z + .09); } col(g.x - 1.5, g.x + 1.5, Y + 2.4, Y + 3.0, g.z - 1.5, g.z + 1.5); }
  for (const x of [-1.75, 1.75]) for (const z of [-1.75, 1.75]) col(HUT.x + x - .1, HUT.x + x + .1, 0, Y + 1.7, HUT.z + z - .1, HUT.z + z + .1);
  col(HUT.x - 1.5, HUT.x + 1.5, Y + 1.9, Y + 3.4, HUT.z - 1.5, HUT.z + 1.5);
  for (const u of UMBRELLAS) col(u.x - .06, u.x + .06, 0, Y + 2.2, u.z - .06, u.z + .06);
  for (const s of SETS) col(s.x - .7, s.x + .7, 0, Y + .8, s.z - .7, s.z + .7); // a whole table set is one box, so nobody wedges between its chairs
  for (const s of SETS) col(s.x - .06, s.x + .06, Y + .8, Y + 2.9, s.z - .06, s.z + .06);
  for (const c of CARS) col(c.x - .95, c.x + .95, 0, Y + 1.45, c.z - 2.25, c.z + 2.25);

  const root = new THREE.Group(); root.name = 'guc'; root.visible = false; S.add(root);
  const spot = makeSpot(S, { x: SPOT.x, y: city.floor(SPOT.x, SPOT.z, 1), z: SPOT.z, r: .7 });
  const card = document.createElement('div'); card.id = 'guccard';
  card.style.cssText = 'position:fixed;left:50%;bottom:110px;transform:translateX(-50%);z-index:2;pointer-events:none;background:#0c1e2ae8;border:1px solid #ffffff1c;border-radius:12px;padding:10px 20px;color:#fff;text-align:center;opacity:0;transition:opacity .25s;font:14px system-ui';
  card.innerHTML = '<div dir="rtl" style="font-size:18px">الجامعة الألمانية بالقاهرة</div><b>German University in Cairo</b><div style="opacity:.7;font-size:12px">A fan-made likeness, not affiliated with the university. Walk in through the gate.</div>';
  document.body.appendChild(card);
  let cardT = 0, zones = null, loading = false, students = null, t = 0;
  const lampsExtra = globalThis.KH_LAMPS_EXTRA ||= [];

  // ---- building, lazily
  const queue = [];
  const mats = () => { let a, b; city.group.traverse(o => { if (!o.isMesh) return; if (o.name === 'newcairo') a = o.material; else if (o.name === 'newcairo-leaf') b = o.material; }); return a && b ? [a, b] : null; };
  async function build([material, leafMat]) {
    const [{ makeRoyal, instanceRoyal }, { loadCars, makeCar }] = await Promise.all([import(`../../${TOWN}/street-trees.js`), import(`../../${TOWN}/station-wash-cars.js`)]);
    const ROYAL = makeRoyal(leafMat);
    zones = [];
    for (const z of ZONES) queue.push(() => {
      const near = new THREE.Group(), far = new THREE.Group(); near.name = 'guc-near ' + z.id; far.name = 'guc-far ' + z.id;
      for (const isFar of z.always ? [false] : [false, true]) {
        const G = new Geo(); G.leaf = new Leaves(); G.palms = [];
        const C = { col: (x0, x1, y0, y1, z0, z1) => { if (!isFar && !z.always) col(x0, x1, y0, y1, z0, z1); } };
        z.fn(C, G, isFar);
        const parent = isFar ? far : near;
        for (const [list, mat, cast] of [[G, material, !isFar], [G.leaf, leafMat, true]]) { const g = list.geometry(); if (!g) continue; const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; parent.add(m); }
        if (G.palms.length) instanceRoyal(ROYAL, G.palms, parent, isFar);
      }
      // the far build of a zone leaves palms out, so it borrows the near build's places
      root.add(near, far); if (z.always) near.traverse(o => { o.castShadow = false; }); else zones.push({ x: z.x, z: z.z, near, far });
    });
    queue.push(() => models().catch(e => console.warn('guc: models', e.message)));
    queue.push(() => lettering());
    queue.push(() => platform());
    queue.push(() => fence());
    queue.push(() => shade());
    queue.push(() => water());
    queue.push(() => cars(loadCars, makeCar).catch(e => console.warn('guc: cars', e.message)));
    queue.push(() => people().catch(e => console.warn('guc: students', e.message)));
  }

  async function models() {
    const L = new GLTFLoader(), names = ['gazebo', 'hut', 'umbrella', 'beanbag', 'fountain', 'gate', 'booth', 'chair', 'table', 'parasol'];
    const glb = Object.fromEntries(await Promise.all(names.map(async n => [n, (await L.loadAsync(DIR + n + '.glb')).scene])));
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), V = new THREE.Vector3(1, 1, 1), W = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    const place = (name, list, { shadow = true, tint, far = 130 } = {}) => {
      const g = new THREE.Group(); g.name = 'guc-' + name; const scene = glb[name]; scene.updateMatrixWorld(true);
      // the files are Z-up unless the exporter already turned them
      const bb = new THREE.Box3().setFromObject(scene), s = bb.getSize(new THREE.Vector3()), zup = bb.min.z > -.06 && bb.min.y < -.06 && s.y > s.z * .5;
      const byMat = new Map(); // parts of one material are drawn in one go
      scene.traverse(o => { if (!o.isMesh) return; const geo = o.geometry.clone().applyMatrix4(o.matrixWorld); if (zup) geo.rotateX(-PI / 2); const flat = geo.index ? geo.toNonIndexed() : geo; flat.computeVertexNormals();
        const mc = o.material, key = mc.name + mc.color.getHexString() + mc.roughness + mc.metalness; (byMat.get(key) || byMat.set(key, { mc, geos: [] }).get(key)).geos.push(flat); });
      for (const { mc, geos } of byMat.values()) {
        for (const gg of geos) for (const k of Object.keys(gg.attributes)) if (k !== 'position' && k !== 'normal') gg.deleteAttribute(k);
        const flat = geos.length > 1 ? mergeGeometries(geos) : geos[0];
        const mat = mc.clone(); if (/thatch|wood|paint|stone/.test(mat.name)) mat.envMapIntensity = .7;
        if (/stucco/.test(mat.name)) plaster(flat, mat);
        grain(mat);
        const im = new THREE.InstancedMesh(flat, mat, list.length); const tinted = tint && /paint/.test(mat.name); if (tinted) mat.color.set(0xffffff);
        list.forEach((p, i) => { M.compose(P.set(p.x, Y + (p.y || 0), p.z), Q.setFromAxisAngle(UP, p.yaw || 0), p.s ? W.set(p.s, 1, p.s) : V); im.setMatrixAt(i, M); if (tinted) im.setColorAt(i, new THREE.Color(tint(p))); });
        im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere(); g.add(im); }
      g.userData = { far, x: list.reduce((a, p) => a + p.x, 0) / list.length, z: list.reduce((a, p) => a + p.z, 0) / list.length }; root.add(g); zoneProps.push(g);
    };
    place('gazebo', GAZEBOS);
    place('parasol', SETS.map(s => ({ ...s, s: .9 })), { far: 150 });
    place('table', SETS, { far: 80 });
    place('chair', CHAIRS, { far: 70 });
    place('hut', [HUT], { far: 220 });
    place('umbrella', UMBRELLAS, { tint: p => p.navy ? 0x2c3f78 : [0xc08d58, 0xc08d58, 0xd9772a, 0xb4584a][(Math.abs(p.x * 7 + p.z * 3) | 0) % 4] });
    place('beanbag', BAGS, { tint: p => p.c, shadow: false, far: 70 });
    place('fountain', [{ x: FOUNT.x, z: FOUNT.z, y: .004 }], { shadow: false });
    place('gate', [{ x: GATE.x, z: GATE.z }], { far: 240 });
    place('booth', [{ x: GATE.x, z: GATE.z }], { far: 170 });
  }
  const zoneProps = [];

  // rendered plaster for the gate and its booth: a fine trowelled grain laid on by the face it sits on, with a bump, and
  // the grime that gathers near the ground
  let trowel = null;
  function plaster(geo, mat) {
    if (!trowel) { let q = 11; const rn = () => (q = (q * 16807) % 2147483647) / 2147483647;
      trowel = canvasSign(512, 512, g => { g.fillStyle = '#e9e9e9'; g.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 260; i++) { const x = rn() * 512, y = rn() * 512, r = 14 + rn() * 50, q2 = g.createRadialGradient(x, y, 0, x, y, r); q2.addColorStop(0, rn() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(120,110,100,.035)'); q2.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = q2; g.fillRect(x - r, y - r, r * 2, r * 2); }
        g.lineCap = 'round'; for (let i = 0; i < 700; i++) { const x = rn() * 512, y = rn() * 512, a = rn() * 6.28; g.strokeStyle = rn() < .5 ? 'rgba(255,255,255,.16)' : 'rgba(90,80,70,.11)'; g.lineWidth = 1 + rn() * 3; g.beginPath(); g.arc(x, y, 6 + rn() * 16, a, a + .5 + rn()); g.stroke(); }
        for (let i = 0; i < 9000; i++) { g.fillStyle = rn() < .5 ? 'rgba(60,50,40,.16)' : 'rgba(255,255,255,.3)'; const s = 1 + rn() * 1.6; g.fillRect(rn() * 512, rn() * 512, s, s); } });
      trowel.wrapS = trowel.wrapT = THREE.RepeatWrapping; trowel.needsUpdate = true; }
    const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      uv[i * 2] = (ax > ay && ax > az ? p.getZ(i) : p.getX(i)) / 2.2; uv[i * 2 + 1] = (ay >= ax && ay >= az ? p.getZ(i) : p.getY(i)) / 2.2; }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    mat.map = trowel; mat.bumpMap = trowel; mat.bumpScale = .7; mat.envMapIntensity = .9; mat.color.multiplyScalar(1.22);
    mat.emissive.copy(mat.color).multiplyScalar(.06); // it stays golden on the side turned from the sun
    mat.onBeforeCompile = sh => {
      sh.vertexShader = 'varying float gH;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n gH = transformed.y;');
      sh.fragmentShader = 'varying float gH;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(.82, 1.02, smoothstep(.1, 1.5, gH));');
    };
    mat.customProgramCacheKey = () => 'guc-plaster';
  }

  // the Sculta pieces carry flat colours: give them grain from their own place in the world (straw, wood, woven cloth, stone)
  function grain(mat) {
    const kind = /thatch/.test(mat.name) ? 0 : /wood/.test(mat.name) ? 1 : /paint/.test(mat.name) ? 2 : /stone/.test(mat.name) ? 3 : -1; if (kind < 0) return;
    mat.onBeforeCompile = sh => {
      sh.vertexShader = 'varying vec3 gW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vec4 gp = vec4(transformed, 1.);\n #ifdef USE_INSTANCING\n gp = instanceMatrix * gp;\n #endif\n gW = (modelMatrix * gp).xyz;');
      sh.fragmentShader = `varying vec3 gW; float gh(vec3 p){ return fract(sin(dot(p, vec3(41.3, 289.1, 97.7))) * 43758.5); }
        float gn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(gh(i), gh(i+vec3(1,0,0)), f.x), mix(gh(i+vec3(0,1,0)), gh(i+vec3(1,1,0)), f.x), f.y), mix(mix(gh(i+vec3(0,0,1)), gh(i+vec3(1,0,1)), f.x), mix(gh(i+vec3(0,1,1)), gh(i+vec3(1,1,1)), f.x), f.y), f.z); }\n` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        { float near = 1. - smoothstep(14., 45., length(vViewPosition));
          vec3 q = ${['vec3(gW.x * 26., gW.y * 4., gW.z * 26.)', 'vec3(gW.x * 30., gW.y * 3., gW.z * 30.)', 'gW * 45.', 'gW * 14.'][kind]};
          float v = gn(q), w = gn(gW * 2.3);
          diffuseColor.rgb *= 1. + (v - .5) * ${['.95', '.6', '.22', '.35'][kind]} * near + (w - .5) * .4;
          ${kind === 0 ? 'diffuseColor.rgb *= .82 + .36 * smoothstep(.0, .5, abs(fract(gW.y * 6.5 + v * .6) - .5));' : ''} }`);
    };
    mat.customProgramCacheKey = () => 'guc-grain' + kind;
  }

  // the Platform's paving: small interlocking blocks laid in herringbone, its corners rounded, and the kiosks' names
  function platform() {
    const tile = canvasSign(512, 512, g => { let q = 3; const rn = () => (q = (q * 16807) % 2147483647) / 2147483647; g.fillStyle = '#8d857a'; g.fillRect(0, 0, 512, 512);
      const u = 32; for (let j = -2; j < 18; j++) for (let i = -2; i < 18; i++) { const k = ((i - j) % 4 + 4) % 4; if (k !== 0 && k !== 3) continue; const w = k === 0 ? 2 : 1, h = k === 0 ? 1 : 2;
        const v = 150 + rn() * 34 | 0, warm = rn() < .16; for (const [ox, oy] of [[0, 0], [512, 0], [0, 512], [-512, 0], [0, -512]]) { g.fillStyle = warm ? `rgb(${v + 6},${v - 22},${v - 40})` : `rgb(${v + 14},${v + 5},${v - 9})`; g.fillRect(i * u + ox + 1.5, j * u + oy + 1.5, w * u - 3, h * u - 3); } }
      for (let i = 0; i < 5200; i++) { g.fillStyle = rn() < .5 ? 'rgba(0,0,0,.14)' : 'rgba(255,255,255,.13)'; g.fillRect(rn() * 512, rn() * 512, 2, 2); } });
    tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(1 / 3.2, 1 / 3.2); tile.needsUpdate = true;
    const P = PLATFORM, r = P.r, sh = new THREE.Shape(); // shape y is -z once laid flat
    sh.moveTo(P.x0 + r, -P.z0); sh.lineTo(P.x1 - r, -P.z0); sh.quadraticCurveTo(P.x1, -P.z0, P.x1, -P.z0 - r); sh.lineTo(P.x1, -P.z1 + r); sh.quadraticCurveTo(P.x1, -P.z1, P.x1 - r, -P.z1);
    sh.lineTo(P.x0 + r, -P.z1); sh.quadraticCurveTo(P.x0, -P.z1, P.x0, -P.z1 + r); sh.lineTo(P.x0, -P.z0 - r); sh.quadraticCurveTo(P.x0, -P.z0, P.x0 + r, -P.z0);
    const geo = new THREE.ShapeGeometry(sh, 8); geo.rotateX(-PI / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tile, color: 0xb3a493, roughness: .92, metalness: 0 })); m.position.y = Y + .016; m.receiveShadow = true; m.userData = { far: 170, x: P.x, z: P.z }; root.add(m); zoneProps.push(m);
    for (const k of KIOSKS) {
      const tx = canvasSign(512, 96, (g, w, h) => { g.fillStyle = '#' + k.color.toString(16).padStart(6, '0'); g.fillRect(0, 0, w, h); g.strokeStyle = '#f4ead2'; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16);
        g.fillStyle = '#fff6e0'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = 'bold 54px Georgia'; g.fillText(k.name, w * .34, h / 2 + 3); g.direction = 'rtl'; g.font = 'bold 48px "Segoe UI", Tahoma'; g.fillText(k.ar, w * .76, h / 2 + 2); });
      const mat = new THREE.MeshStandardMaterial({ map: tx, roughness: .5, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: .12 }); signMats.push(mat);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(2.9, .5), mat); s.position.set(k.x + k.face * .935, Y + 2.475, k.z); s.rotation.y = k.face * PI / 2; root.add(s);
    }
  }

  // the Social Hub's fence: galvanised chain link, the woven diamonds of a sports court, on slim grey posts and rails
  function fence() {
    const tx = canvasSign(128, 128, g => { g.clearRect(0, 0, 128, 128); g.lineCap = 'round'; g.lineJoin = 'round';
      // each upright wire is a flattened coil: it zigzags and locks into its neighbours' bends
      for (const [w, c, dx] of [[6, '#5d6368', 1], [4, '#a4abb1', 0], [1.3, '#dde2e6', -.8]]) { g.lineWidth = w; g.strokeStyle = c;
        for (let i = -1; i <= 4; i++) { const x = i * 32 + dx, s = i & 1 ? -1 : 1; g.beginPath(); for (let k = -1; k <= 5; k++) g[k < 0 ? 'moveTo' : 'lineTo'](x + 16 * s * (k & 1 ? -1 : 1), k * 32); g.stroke(); } } });
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8; tx.needsUpdate = true; // (canvasSign has already sent it to the graphics chip)
    const pos = [], uv = [], idx = [], M = 140, cell = .34;
    for (let i = 0; i < M; i++) { const a = i / M * PI * 2, b = (i + 1) / M * PI * 2, y0 = inGateway((a + b) / 2, .012) ? FENCE.door + .56 : .06, n = pos.length / 3;
      for (const [t, y] of [[a, y0], [b, y0], [b, FENCE.h], [a, FENCE.h]]) { pos.push(CIRCLE.x + cos(t) * FENCE.r, Y + y, CIRCLE.z + sin(t) * FENCE.r); uv.push(t * FENCE.r / cell, y / cell); }
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tx, alphaTest: .25, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .42, metalness: .55 })); m.userData = { far: 170, x: CIRCLE.x, z: CIRCLE.z }; root.add(m); zoneProps.push(m);
    const steel = new THREE.MeshStandardMaterial({ color: 0x8b9196, roughness: .42, metalness: .65 });
    const rail = (y, rad, from, span) => { const r = new THREE.Mesh(new THREE.TorusGeometry(FENCE.r, rad, 6, 90, span), steel); r.rotation.x = PI / 2; r.rotation.z = from; r.position.set(CIRCLE.x, Y + y, CIRCLE.z); r.userData = { far: 170, x: CIRCLE.x, z: CIRCLE.z }; root.add(r); zoneProps.push(r); };
    rail(FENCE.h, .04, 0, PI * 2); // the top rail runs right round, over the gateways too
    for (const [y, rad] of [[.1, .025], [FENCE.h * .5, .012]]) for (const g of FENCE.gates) rail(y, rad, g + FENCE.gap, PI - FENCE.gap * 2);
    const sign = (w, h, text, ar, bg) => { const t = canvasSign(512, 96, (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = '#fff6e0'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = 'bold 46px Georgia'; g.fillText(text, W * .32, H / 2 + 3, W * .58); g.direction = 'rtl'; g.font = 'bold 44px "Segoe UI", Tahoma'; g.fillText(ar, W * .8, H / 2 + 2, W * .36); });
      const mat = new THREE.MeshStandardMaterial({ map: t, roughness: .5, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .12 }); signMats.push(mat); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); };
    for (const g of FENCE.gates) { const z = CIRCLE.z + sin(g) * cos(FENCE.gap) * FENCE.r; for (const d of [-1, 1]) { const s = sign(3.0, .5, 'The Social Hub', 'الملتقى', '#23485f'); s.position.set(CIRCLE.x, Y + FENCE.door + .28, z + d * .075); s.rotation.y = d > 0 ? 0 : PI; root.add(s); } }
    for (const b of BOOTHS) if (b.name) { const sideZ = Math.abs(sin(b.a)) > .5, fx = sideZ ? 0 : -Math.sign(cos(b.a)), fz = sideZ ? -Math.sign(sin(b.a)) : 0, s = sign(2.2, .42, b.name, b.ar, '#23485f'); s.position.set(b.x + fx * .715, Y + 2.07, b.z + fz * .715); s.rotation.y = Math.atan2(fx, fz); root.add(s); }
  }

  // soft contact shadows where things meet the ground: one mesh of gradient strips and blobs
  function shade() {
    const strip = canvasSign(8, 64, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(0,0,0,.55)'); q.addColorStop(.35, 'rgba(0,0,0,.22)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
    const blob = canvasSign(64, 64, g => { const q = g.createRadialGradient(32, 32, 4, 32, 32, 31); q.addColorStop(0, 'rgba(0,0,0,.5)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
    const mesh = (tx, quads) => { const pos = [], uv = [], idx = []; for (const q of quads) { const n = pos.length / 3; for (const [x, z] of q) pos.push(x, Y + .046, z); uv.push(0, 1, 1, 1, 1, 0, 0, 0); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.renderOrder = 1; m.userData = { far: 160, x: 378, z: 135 }; root.add(m); zoneProps.push(m); };
    const strips = [], blobs = [];
    const edge = (x0, z0, x1, z1, nx, nz, d = 1.3) => strips.push([[x0, z0], [x1, z1], [x1 + nx * d, z1 + nz * d], [x0 + nx * d, z0 + nz * d]]);
    for (const b of BLOCKS) for (const [a, c, n, , shut] of walls(b)) if (!shut) edge(a[0], a[1], c[0], c[1], n[0], n[1]);
    for (const [x0, x1, z0, z1] of WALLS) if (x1 - x0 > z1 - z0) { edge(x0, z0, x1, z0, 0, -1); edge(x0, z1, x1, z1, 0, 1); } else { edge(x0, z0, x0, z1, -1, 0); edge(x1, z0, x1, z1, 1, 0); }
    const at = (x, z, r, rz = r) => blobs.push([[x - r, z - rz], [x + r, z - rz], [x + r, z + rz], [x - r, z + rz]]);
    for (const g of GAZEBOS) at(g.x, g.z, 2.4); at(HUT.x, HUT.z, 3.4); for (const c of CARS) at(c.x, c.z, 1.5, 3); for (const b of BAGS) at(b.x, b.z, .65); for (const u of UMBRELLAS) at(u.x, u.z, 2.1); for (const s of SETS) { at(s.x, s.z, 1.5); } for (const k of KIOSKS) at(k.x, k.z, 1.7, 2.3); for (const u of [-8.8, -4.6, 4.6, 8.8]) at(GATE.x + u, GATE.z, 1.1); at(GATE.x, GATE.z, 2);
    mesh(strip, strips); mesh(blob, blobs);
  }

  function canvasSign(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; R.initTexture(tx); return tx;
  }
  const signMats = [];
  function lettering() {
    const add = (tx, w, h, x, y, z, ry, o = {}) => { const mat = new THREE.MeshStandardMaterial({ map: tx, transparent: true, roughness: .45, metalness: .1, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: .12, polygonOffset: true, polygonOffsetFactor: -2 }); signMats.push(mat);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; root.add(m); return m; };
    const main = canvasSign(2048, 224, (g, w, h) => { g.textBaseline = 'middle';
      g.fillStyle = '#c4202a'; g.font = '900 190px Arial'; g.textAlign = 'left'; g.fillText('GUC', 20, h / 2 + 6, 412);
      g.fillStyle = '#e0a521'; g.fillRect(455, 30, 12, h - 60);
      g.fillStyle = '#1d1f24'; g.textAlign = 'center'; g.direction = 'rtl'; g.font = 'bold 100px "Segoe UI", Tahoma, Arial'; g.fillText('الجامعة الألمانية بالقاهرة', 1260, 68);
      g.direction = 'ltr'; g.font = '600 76px Arial'; g.fillText('German University in Cairo', 1260, 170); });
    // the name again on the two low walls of the street front
    for (const x of [GATE.x - 18, GATE.x + 18]) add(main, 8.6, .94, x, Y + 1.05, 69.73, PI);
    // on the gate itself the name is stacked, as on the real one: the three letters over the Arabic
    const crest = canvasSign(1024, 256, (g, w) => { g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#35353a'; g.font = '700 146px Arial'; g.fillText('GUC', w / 2, 78);
      g.fillStyle = '#2a1c10'; g.direction = 'rtl'; g.font = 'bold 82px "Segoe UI", Tahoma, Arial'; g.fillText('الجامعة الألمانية بالقاهرة', w / 2, 200, w - 30); });
    add(crest, 8.4, 2.1, GATE.x, Y + 7.07, GATE.z - .665, PI);
    add(crest, 8.4, 2.1, GATE.x, Y + 7.07, GATE.z + .665, 0);
    const letter = s => canvasSign(256, 256, (g, w, h) => { g.fillStyle = '#2a2523'; g.font = 'bold 170px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, w / 2, h / 2 + 8); });
    // each wing wears its number on its longest open wall
    for (const b of BLOCKS) { if (b.style === 'hall') continue; const w = walls(b).filter(w => !w[4]).sort((p, q) => q[3] - p[3])[0]; if (!w) continue; const [a, c, n] = w;
      const u = b.door != null ? .25 : .5;
      add(letter(b.name), 1.25, 1.25, a[0] + (c[0] - a[0]) * u + n[0] * .08, Y + 3.85, a[1] + (c[1] - a[1]) * u + n[1] * .08, Math.atan2(n[0], n[1])); }
    // flags on the forecourt: Germany's and Egypt's
    const flag = bands => canvasSign(192, 128, (g, w, h) => bands.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * h / 3, w, h / 3 + 1); if (bands[1] === '#ffffff' && i === 1) { g.fillStyle = '#c09a3a'; g.fillRect(w / 2 - 9, h / 2 - 16, 18, 30); g.fillRect(w / 2 - 20, h / 2 - 8, 40, 9); } }));
    const pole = new THREE.MeshStandardMaterial({ color: 0xc8ccd0, metalness: .8, roughness: .3 });
    const EG = ['#c8102e', '#ffffff', '#141414'], DE = ['#1c1c1c', '#b81e1e', '#e6b41e'], GU = ['#f3f1ec', '#f3f1ec', '#e0a521'];
    [DE, GU, EG, GU, DE].forEach((b, i) => { const x = GATE.x + (i - 2) * .9, z = 81.5, h = i === 2 ? 9.4 : 8.4;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(.045, .065, h, 8), pole); p.position.set(x, Y + h / 2, z); p.castShadow = true; root.add(p); col(x - .07, x + .07, 0, Y + h, z - .07, z + .07);
      const g = new THREE.PlaneGeometry(.8, .55, 10, 2), a = g.attributes.position; for (let k = 0; k < a.count; k++) { const u = a.getX(k) + .4; a.setZ(k, sin(u * 7 + i) * .07 * u / .8); a.setY(k, a.getY(k) - .18 * u * u); } g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: flag(b), side: THREE.DoubleSide, roughness: .8 })); m.position.set(x + .43, Y + h - .35, z); root.add(m); });
  }

  // the jets: arcs of drops, all moved in the shader
  let waterT = null;
  function water() {
    const N = 12 * 70 + 90 + 2 * 26 * 22, pos = new Float32Array(N * 3), seed = new Float32Array(N * 3); let k = 0;
    for (let j = 0; j < 12; j++) for (let i = 0; i < 70; i++, k++) seed.set([j / 12 * PI * 2, i / 70, Math.random()], k * 3);
    for (let i = 0; i < 90; i++, k++) seed.set([-1, i / 90, Math.random()], k * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(seed, 3));
    waterT = { value: 0 };
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: waterT },
      vertexShader: `attribute vec3 aS; uniform float t; varying float vA; void main() { float p = fract(aS.y + t * (aS.x < 0. ? .65 : .9)); vec3 v;
        if (aS.x < 0.) { float a = aS.z * 6.283; v = vec3(cos(a) * p * .45, sin(p * 3.1416) * (3.2 - aS.z), sin(a) * p * .45); }
        else { float r = 3.1 - p * 1.9; v = vec3(cos(aS.x) * r, sin(p * 3.1416) * 1.35, sin(aS.x) * r); v.xz += (vec2(aS.z, fract(aS.z * 7.3)) - .5) * .12 * p; }
        v.y += .15; vA = .75 - p * .4; vec4 mv = modelViewMatrix * vec4(v, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((34. + aS.z * 30.) / -mv.z, 1., 14.); }`,
      fragmentShader: 'varying float vA; void main() { float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(.82, .9, .95, vA * smoothstep(.5, .15, d)); }' });
    const pts = new THREE.Points(g, m); pts.position.set(FOUNT.x, Y, FOUNT.z); pts.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), 5); pts.renderOrder = 3;
    pts.userData = { far: 70, x: FOUNT.x, z: FOUNT.z }; root.add(pts); zoneProps.push(pts);
  }

  async function cars(loadCars, makeCar) {
    const models = await loadCars(), list = Object.values(models).filter(Boolean); if (!list.length) return;
    const tints = [0xd9dbdd, 0x14161a, 0x8d9296, 0x7a1620, 0x1d3052, 0xbfc3c6];
    const g = new THREE.Group(); g.name = 'guc-cars';
    const made = CARS.map((c, i) => { const car = makeCar(list[i % list.length], tints[(i * 5) % tints.length]); car.group.position.set(c.x, Y, c.z); car.group.rotation.y = c.yaw; car.lod(false); g.add(car.group); return car; });
    g.userData = { far: 90, x: 337, z: 88, made }; root.add(g); zoneProps.push(g);
  }

  async function people() {
    const P = city.parts.people; if (!P?.assets) return;
    const [{ makeCrowdMeshes, newPerson, playClip }, { makeLook }] = await Promise.all([import(`../../${TOWN}/people-render.js`), import(`../../${TOWN}/people-looks.js`)]);
    let q = 7; const rn = () => (q = (q * 16807) % 2147483647) / 2147483647;
    const assets = P.assets, names = assets.names, list = [];
    const WHO = ['youth_tee', 'girl_bob', 'youth_hoodie', 'girl_long', 'man_tee', 'girl_pony', 'girl_curly', 'man_polo', 'woman_tunic', 'girl_bun', 'man_shirt'].filter(n => names.includes(n));
    const person = (x, z, yaw, clip, y = 0) => { const name = WHO[list.length % WHO.length], look = makeLook(name, rn, true), p = newPerson(assets, names.indexOf(name), look, { x, y: Y + y, z, yaw, vis: true }); playClip(assets, p, clip, rn(), 0); p.rate = .85 + rn() * .3; list.push(p); return p; };
    BAGS.forEach((b, i) => { if (i % 3 === 0) person(b.x, b.z, b.yaw, 'sit', -.2); });
    for (const u of UMBRELLAS) if (rn() < .4) { const a = rn() * 6.28; person(u.x + cos(a) * .9, u.z + sin(a) * .9, a + PI + PI / 2, 'idle'); }
    // the crowd on the round: on the long benches and standing in talk
    TABLES.forEach(([x, z], i) => { person(x - .7 + (i % 3) * .5, z - .8, 0, 'sit'); if (i % 2) person(x + .8, z + .8, PI, 'sit'); });
    for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 2.5 + (i * 37 % 11), x = CIRCLE.x + cos(a) * d, z = CIRCLE.z + sin(a) * d; person(x, z, PI / 2, 'idle'); person(x + .95, z + .2, -PI / 2, 'idle'); }
    CHAIRS.forEach((c, i) => { if ((i * 7 + c.set) % 4 === 0) person(c.x, c.z, c.yaw, 'sit'); }); // at the tables of the Platform
    KIOSKS.forEach((k, i) => { person(k.x + k.face * 1.9, k.z - .5, -k.face * PI / 2, 'idle'); if (i % 2 === 0) person(k.x + k.face * 1.95, k.z + .6, -k.face * PI / 2, 'idle'); person(k.x - k.face * .2, k.z + .3, k.face * PI / 2, 'idle'); });
    for (const [x, z] of [[374.2, 192.9], [379.5, 184.7], [369, 196.2], [370.3, 152.4]]) { person(x, z, PI / 2, 'idle'); person(x + .9, z + .15, -PI / 2, 'idle'); }
    person(GATE.x - 6.6, 92, PI / 2, 'sit'); person(GATE.x + 4.6, 100, -PI / 2, 'sit');
    for (const [x, z] of [[370, 116], [383, 168], [395, 108], [396, 176], [355, 170], [320, 182], [GATE.x + 10, 80]]) { person(x, z, PI / 2, 'idle'); person(x + 1, z + .2, -PI / 2, 'idle'); }
    // walkers: round the road, down the entrance walks, round the gazebo garden
    const walkers = [];
    for (let i = 0; i < 8; i++) { const p = person(0, 0, 0, 'walkS'); walkers.push({ p, c: CIRCLE, ring: CIRCLE.r + 1.6 + (i % 3) * .8, a: i * .8 + rn(), dir: i & 1 ? 1 : -1 }); }
    for (let i = 0; i < 4; i++) { const p = person(0, 0, 0, 'walkS'); walkers.push({ p, c: GARDEN, ring: 9.4, a: i * 1.6 + rn(), dir: i & 1 ? 1 : -1 }); }
    for (const a of [[374.15, 176, 374.15, 195.8], [385.2, 179.5, 385.2, 199], [366.5, 196.1, 382.5, 196.1]]) { const p = person(a[0], a[1], 0, 'walkS'); walkers.push({ p, a, s: rn(), dir: 1 }); }
    for (let i = 0; i < 8; i++) { const p = person(0, 0, 0, 'walkS'); walkers.push({ p, a: i < 5 ? [GATE.x - 8 + (i % 2) * 14 + (i >> 1) * .7, 78, GATE.x - 8 + (i % 2) * 14 + (i >> 1) * .7, 121] : [394 + i - 5, 92, 394 + i - 5, 180], s: rn(), dir: 1 }); }
    const group = new THREE.Group(); group.name = 'guc-students'; root.add(group);
    const crowd = makeCrowdMeshes(group, assets, list, { lodDist: 7, farDist: 70, own: true });
    for (const r of crowd.recs) r.mesh.castShadow = false;
    students = { group, list, walkers };
  }

  function step(dt) {
    t += dt;
    if (students && students.group.visible) {
      for (const w of students.walkers) { const p = w.p, v = (p.info?.v || 1.1) * p.sw * .72;
        if (w.ring) { w.a += w.dir * v * dt / w.ring; p.x = w.c.x + cos(w.a) * w.ring; p.z = w.c.z + sin(w.a) * w.ring; p.yaw = Math.atan2(-sin(w.a) * w.dir, cos(w.a) * w.dir); }
        else { const [x0, z0, x1, z1] = w.a, L = hypot(x1 - x0, z1 - z0); w.s += w.dir * v * dt / L; if (w.s > 1) { w.s = 1; w.dir = -1; } if (w.s < 0) { w.s = 0; w.dir = 1; } p.x = x0 + (x1 - x0) * w.s; p.z = z0 + (z1 - z0) * w.s; p.yaw = Math.atan2((x1 - x0) * w.dir, (z1 - z0) * w.dir); }
        p.wait = 0; }
      for (const p of students.list) { const c = p.info, k = dt * p.rate * c.n / c.dur; p.fr = c.loop ? (p.fr + k) % c.n : min(c.n - 1, p.fr + k); if (p.bW > 0) p.bW = max(0, p.bW - dt / p.bFade); }
    }
    if (spot.step(dt, st, true)) cardT = 6;
    if (cardT > 0) { cardT -= dt; if (hypot(st.x - SPOT.x, st.z - SPOT.z) > 6) cardT = 0; }
  }

  function draw(dt) {
    card.style.opacity = cardT > 0 ? '1' : '0';
    spot.draw(dt || 0, st);
    const c = cam.position, d = hypot(max(298 - c.x, 0, c.x - AREA.x1), max(50 - c.z, 0, c.z - AREA.z1));
    root.visible = d < 215;
    if (!root.visible) return;
    if (!zones) { const m = d < 205 && !loading && mats(); if (m) { loading = true; build(m).catch(e => console.warn('guc: build', e.message, e.stack)); } }
    if (queue.length) queue.shift()();
    for (const z of zones || []) { const dz = hypot(z.x - c.x, z.z - c.z); z.near.visible = dz < (z.near.visible ? 100 : 92); z.far.visible = !z.near.visible; }
    for (const p of zoneProps) { const u = p.userData, dz = hypot(u.x - c.x, u.z - c.z); p.visible = dz < u.far; if (u.made && p.visible) for (const car of u.made) car.lod(hypot(car.group.position.x - c.x, car.group.position.z - c.z) < 16); }
    if (students) students.group.visible = hypot(378 - c.x, 135 - c.z) < 130;
    if (waterT) waterT.value = t;
    for (const m of signMats) m.emissiveIntensity = .1 + .75 * (globalThis.KH_TIME?.night || 0);
  }

  // lamps after dark, shared with the city's own lighting
  for (const [x, z] of [[373, 69], [385, 69], [378, 90], [378, 110], [376, 127], [376, 159], [374, 188], [407, 133], [368, 198], [383, 182], [397, 110], [344, 164]]) lampsExtra.push([x, z, 4.6, .42, .29, .14, Y]);

  const shut = DOORS.map(d => { const m = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h), new THREE.MeshStandardMaterial({ color: 0x1b2730, roughness: .15, metalness: .6 })); m.position.set(d.x, d.y + d.h / 2, d.z + .02); m.rotation.y = PI; ctx.S.add(m); return m; });
  let inside = null;
  try { inside = await (await import('./interiors/index.js')).makeInteriors(ctx, DOORS); } catch (e) { console.warn('guc: interiors off:', e.message); }

  return {
    step(dt, inp) { step(dt, inp); try { inside?.step?.(dt, inp); } catch (e) { console.warn('guc: interiors', e.message); inside = null; } },
    draw(dt, snap) { draw(dt); DOORS.forEach((d, i) => { const k = hypot(st.x - d.x, st.z - d.z), far = hypot(max(298 - cam.position.x, 0, cam.position.x - AREA.x1), max(50 - cam.position.z, 0, cam.position.z - AREA.z1)); shut[i].visible = (k > 26 || !inside) && far < 215; }); try { inside?.draw?.(dt, snap); } catch (e) { console.warn('guc: interiors', e.message); inside = null; } },
    reset() { spot.reset(); cardT = 0; inside?.reset?.(); },
  };
}
