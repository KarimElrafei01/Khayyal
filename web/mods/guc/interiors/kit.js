// Building kit for the GUC interiors: PBR materials lit only by their own indoor surroundings (the city's sun stays outside),
// canvas textures drawn here, shade baked into vertex colours, and geometry merged by material so a room is a few draw calls.
import * as THREE from 'three';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '/node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';
const { min, max, PI, hypot } = Math;
export const cl = (v, a = 0, b = 1) => min(b, max(a, v));

let seed = 11;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export function canvas(R, w, h, draw, { repeat, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  R.initTexture(t); return t;
}
const speckle = (g, w, h, n, a, s = 2) => { for (let i = 0; i < n; i++) { const v = rnd() < .5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${rnd() * a})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * s, 1 + rnd() * s); } };

// ---- the room's own surroundings: cream walls, grey floor and bright ceiling panels, turned into a reflection map
function surroundings(R) {
  const s = new THREE.Scene(), face = (col, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.BackSide });
  s.add(new THREE.Mesh(new THREE.BoxGeometry(12, 4.4, 9), [face(0xd8d0c0, .8), face(0xd8d0c0, .66), face(0xf2efe8, 1.0), face(0x8d877d, .6), face(0xdcd6ca, .74), face(0xd8d0c0, .7)]));
  for (const x of [-3.5, 0, 3.5]) for (const z of [-2.4, 2.4]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .7).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff6e6).multiplyScalar(6) })); m.position.set(x, 2.15, z); s.add(m); }
  const pm = new THREE.PMREMGenerator(R), t = pm.fromScene(s, .03).texture; pm.dispose();
  s.traverse(o => { o.geometry?.dispose(); });
  return t;
}

export function makeKit(ctx) {
  const { R } = ctx, env = surroundings(R), cache = {};
  const NODIR = THREE.ShaderChunk.lights_fragment_begin.replace('( NUM_DIR_LIGHTS > 0 )', '( 0 == 1 )');
  // a standard PBR material that the sun and the city's fill lights do not reach
  const std = (name, o = {}) => {
    if (cache[name]) return cache[name];
    const m = new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: 1.05, vertexColors: true, roughness: .8, metalness: 0, ...o });
    m.name = 'guc-in-' + name;
    m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', NODIR); };
    m.customProgramCacheKey = () => 'guc-in';
    return cache[name] = m;
  };
  const tex = (...a) => canvas(R, ...a);

  // floor: 60 cm porcelain tiles with a fine terrazzo fleck, four to the texture
  const tiles = tex(512, 512, (g, w) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const v = 186 + rnd() * 12 | 0; g.fillStyle = `rgb(${v + 4},${v},${v - 8})`; g.fillRect(i * 256, j * 256, 256, 256); }
    speckle(g, w, w, 9000, .22, 2); g.fillStyle = '#8f8a80'; for (const p of [0, 256]) { g.fillRect(p, 0, 3, w); g.fillRect(0, p, w, 3); } }, { repeat: true });
  const tilesR = tex(256, 256, (g, w) => { g.fillStyle = '#4a4a4a'; g.fillRect(0, 0, w, w); speckle(g, w, w, 1800, .25, 6); g.fillStyle = '#d0d0d0'; for (const p of [0, 128]) { g.fillRect(p, 0, 2, w); g.fillRect(0, p, w, 2); } }, { repeat: true, srgb: false });
  const paint = tex(256, 256, (g, w) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); speckle(g, w, w, 5000, .05, 2); }, { repeat: true });
  const wood = (name, base, dark) => tex(512, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 180; i++) { g.strokeStyle = dark; g.globalAlpha = .08 + rnd() * .22; g.lineWidth = .5 + rnd() * 2.5; const y = rnd() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + rnd() * 10 - 5, w * .6, y + rnd() * 10 - 5, w, y); g.stroke(); }
    g.globalAlpha = 1; speckle(g, w, h, 2500, .08, 3); }, { repeat: true });
  const ceilTex = tex(256, 256, (g, w) => { g.fillStyle = '#eeece6'; g.fillRect(0, 0, w, w); speckle(g, w, w, 2600, .12, 2); g.fillStyle = '#a9a7a2'; g.fillRect(0, 0, w, 4); g.fillRect(0, 0, 4, w); }, { repeat: true });

  const M = {
    floor: std('floor', { map: tiles, roughnessMap: tilesR, roughness: 1, envMapIntensity: .92 }),
    wall: std('wall', { map: paint, color: 0xeee7d8, roughness: .92 }),
    accent: std('accent', { map: paint, color: 0x2f4d78, roughness: .8 }),
    terra: std('terra', { map: paint, color: 0xbb6f45, roughness: .85 }),
    ceil: std('ceil', { map: ceilTex, roughness: .95, envMapIntensity: 1.2 }),
    beech: std('beech', { map: wood('beech', '#c99a63', '#7a5228'), roughness: .42 }),
    walnut: std('walnut', { map: wood('walnut', '#7a4a2a', '#2e1a0e'), roughness: .5 }),
    white: std('white', { color: 0xf1efea, roughness: .38 }),
    steel: std('steel', { color: 0xb4b8bd, metalness: .85, roughness: .32 }),
    frame: std('frame', { color: 0x7d838b, metalness: .5, roughness: .45 }),
    black: std('black', { color: 0x1a1b1e, roughness: .42 }),
    plastic: std('plastic', { color: 0x9ea2a5, roughness: .55 }),
    blue: std('blue', { map: paint, color: 0x27508f, roughness: .72 }),
    red: std('red', { color: 0xa8261e, roughness: .45 }),
    yellow: std('yellow', { color: 0xd9a514, roughness: .5 }),
    green: std('green', { color: 0x3f6b2c, roughness: .8 }),
    soil: std('soil', { color: 0x3a2a1e, roughness: 1 }),
    brass: std('brass', { color: 0xc79a4a, metalness: .9, roughness: .3 }),
    glass: std('glass', { color: 0x9fc4d6, metalness: .1, roughness: .05, transparent: true, opacity: .28, depthWrite: false, envMapIntensity: 1.6 }),
    teal: std('teal', { color: 0x46b8b0, roughness: .2, transparent: true, opacity: .85 }),
    lamp: new THREE.MeshBasicMaterial({ name: 'guc-in-lamp', color: new THREE.Color(1.5, 1.42, 1.25), vertexColors: true }),
    day: new THREE.MeshBasicMaterial({ name: 'guc-in-day', vertexColors: true, map: tex(256, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#a9d0f4'); q.addColorStop(.72, '#eef2ee'); q.addColorStop(.74, '#d5b893'); q.addColorStop(1, '#b89569'); g.fillStyle = q; g.fillRect(0, 0, w, h); }) }),
  };
  // a flat picture on a wall (signs, boards, screens). glow: it lights itself
  M.picture = (name, w, h, draw, { glow = false, rough = .4 } = {}) => {
    if (cache[name]) return cache[name];
    const t = tex(w, h, draw);
    if (glow) { const m = new THREE.MeshBasicMaterial({ name: 'guc-in-' + name, map: t, vertexColors: true, color: 0xe8e8e8 }); return cache[name] = m; }
    return std(name, { map: t, roughness: rough });
  };
  return { M, std, tex, env };
}

// ---- a room under construction: pieces collected per material, shade written into their vertex colours, then merged
export function makeRoom(kit, F, ceil) {
  const lists = new Map(), rects = [], solids = [], walls = [], inst = [], blockers = [];
  // how much light reaches a point: corners of the room, and the floor under and around furniture
  const shade = (p, n) => {
    let k = 1;
    for (const w of walls) { // w = the room's inner box
      if (p.x < w.x0 - .05 || p.x > w.x1 + .05 || p.z < w.z0 - .05 || p.z > w.z1 + .05) continue;
      const near = (d, facing) => { if (!facing) k *= 1 - .34 * Math.exp(-max(d, 0) / .42); };
      near(p.x - w.x0, Math.abs(n.x) > .7); near(w.x1 - p.x, Math.abs(n.x) > .7);
      near(p.z - w.z0, Math.abs(n.z) > .7); near(w.z1 - p.z, Math.abs(n.z) > .7);
      if (Math.abs(n.y) < .7) { near(p.y - F, false); k *= 1 - .2 * Math.exp(-max(ceil - p.y, 0) / .5); k *= .9 + .1 * cl((p.y - F) / 2.6); }
      break;
    }
    for (const r of rects) {
      if (p.y > r.top - .02 || p.y < r.y - .06) continue;
      const dx = max(r.x0 - p.x, 0, p.x - r.x1), dz = max(r.z0 - p.z, 0, p.z - r.z1), d = hypot(dx, dz);
      if (d < .55) k *= 1 - r.a * (1 - d / .55) ** 1.6;
    }
    return max(k, .28);
  };
  const P = new THREE.Vector3(), N = new THREE.Vector3();
  const bake = (g, tint = 1) => {
    const pos = g.attributes.position, nor = g.attributes.normal, c = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) { P.fromBufferAttribute(pos, i); N.fromBufferAttribute(nor, i); const k = shade(P, N) * tint; c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
  };
  // texture coordinates in metres, so grain and tiles keep their size on every piece
  const worldUV = (g, size) => { const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      const u = ax > ay && ax > az ? p.getZ(i) : p.getX(i), v = ay >= ax && ay >= az ? p.getZ(i) : p.getY(i); uv.setXY(i, u / size, v / size); } };
  const SIZE = { floor: 1.2, ceil: .6, wall: 2, beech: 1.4, walnut: 1.4 };
  const B = {
    F, ceil, rects, solids, walls, blockers,
    add(mat, g, { keepUV = false } = {}) {
      const geo = g.index ? g.toNonIndexed() : g; if (geo !== g) g.dispose();
      if (!keepUV) worldUV(geo, SIZE[mat.name?.slice(7)] || 1);
      (lists.get(mat) || lists.set(mat, []).get(mat)).push(geo); return geo;
    },
    // box by its two corners; r rounds the edges
    box(mat, x0, x1, y0, y1, z0, z1, r = 0, o) {
      const w = x1 - x0, h = y1 - y0, d = z1 - z0;
      const g = r ? new RoundedBoxGeometry(w, h, d, 2, min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d, min(12, Math.ceil(w / .5)), min(8, Math.ceil(h / .5)), min(12, Math.ceil(d / .5)));
      g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return B.add(mat, g, o);
    },
    cyl(mat, x, y, z, rt, rb, h, seg = 14, rx = 0, rz = 0) { const g = new THREE.CylinderGeometry(rt, rb, h, seg); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); return B.add(mat, g); },
    ball(mat, x, y, z, r, sx = 1, sy = 1, sz = 1) { const g = new THREE.SphereGeometry(r, 16, 11); g.scale(sx, sy, sz); g.translate(x, y, z); return B.add(mat, g); },
    // a flat surface facing dir, cut fine enough for the baked shade to show
    plane(mat, x, y, z, w, h, dir, o) {
      const g = new THREE.PlaneGeometry(w, h, Math.ceil(w / (o?.cut || .26)), Math.ceil(h / (o?.cut || .26)));
      if (dir === 'up') g.rotateX(-PI / 2); else if (dir === 'down') g.rotateX(PI / 2); else g.rotateY({ '+z': 0, '-z': PI, '+x': PI / 2, '-x': -PI / 2 }[dir]);
      g.translate(x, y, z); return B.add(mat, g, o);
    },
    sign(mat, x, y, z, w, h, dir) { return B.plane(mat, x, y, z, w, h, dir, { keepUV: true, cut: 1.5 }); },
    // furniture shade on the floor beneath it
    under(x0, x1, z0, z1, top, a = .42, y = F) { rects.push({ x0, x1, z0, z1, top, a, y }); },
    solid(x0, x1, y0, y1, z0, z1) { solids.push([x0, x1, y0, y1, z0, z1]); },
    // many copies of one small thing: parts = [[mat, geometry]], places = [{x,y,z,yaw}]
    many(parts, places, name) { inst.push({ parts, places, name }); },
    build(group) {
      for (const [mat, list] of lists) { list.forEach(g => bake(g)); const g = mergeGeometries(list, false); list.forEach(x => x.dispose()); const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; if (mat.transparent) m.renderOrder = 2; group.add(m); }
      const Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
      for (const { parts, places, name } of inst) {
        const by = new Map(); for (const [mat, g] of parts) (by.get(mat) || by.set(mat, []).get(mat)).push(g.index ? g.toNonIndexed() : g);
        for (const [mat, list] of by) {
          const g = mergeGeometries(list, false), pos = g.attributes.position, nor = g.attributes.normal, col = new Float32Array(pos.count * 3);
          g.computeBoundingBox(); const bb = g.boundingBox;
          for (let i = 0; i < pos.count; i++) col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = (nor.getY(i) < -.5 ? .5 : 1) * (.72 + .28 * cl((pos.getY(i) - bb.min.y) / .6));
          g.setAttribute('color', new THREE.BufferAttribute(col, 3));
          const im = new THREE.InstancedMesh(g, mat, places.length); im.name = 'guc-in-' + name;
          places.forEach((p, i) => { Mx.compose(P.set(p.x, p.y, p.z), Q.setFromAxisAngle(UP, p.yaw || 0), V); im.setMatrixAt(i, Mx); im.setColorAt(i, C.setScalar(.88 + .12 * rnd())); });
          im.computeBoundingSphere(); group.add(im);
        }
      }
    },
  };
  return B;
}

// ---- small shapes used by the instanced furniture (origin on the floor, facing +z)
export const rbox = (w, h, d, x, y, z, r = .012, rx = 0, ry = 0) => { const g = new RoundedBoxGeometry(w, h, d, 2, min(r, w / 2.01, h / 2.01, d / 2.01)); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };
export const tube = (r, h, x, y, z, rx = 0, rz = 0, seg = 8) => { const g = new THREE.CylinderGeometry(r, r, h, seg); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };
