// The candidate of deep thought: cloth election banners over the lanes of the brick quarter, and small posters hidden round the city.
// Found posters are kept in Q.mem.yafta = [index]; each pays a little, all of them pay well.
import * as THREE from 'three';
const DIR = '/web/parts/yafta/', PAY = 10, ALL = 200, START = 100, { PI, sin, hypot } = Math, rtl = s => '\u2067' + s + '\u2069';
// x, z = middle of the street; axis = the way the banner stretches; w = from wall to wall
const BANNERS = [[0, 152.5, 'x', 7, 4.75], [0, 205, 'x', 7, 4.8], [-35, 160, 'x', 5.2, 4.6], [78, 155, 'x', 5.2, 4.6], [69, 66, 'x', 6, 4.7], [60, 186, 'z', 6, 4.7], [-20, 186, 'z', 6, 4.7]];
// x, z = on the wall; yaw = the way the paper faces (0 = +z)
export const POSTERS = [[52.5, -39.3, PI], [75.3, -24.2, PI / 2], [118.2, -60, -PI / 2], [-63.4, 183, 0], [240, 49.78, PI], [60, -178, 0], [297.6, 20, -PI / 2], [-118.5, 10, -PI / 2], [-56.45, 92, 0], [95.1, 85, PI]];

export async function init(ctx) {
  if (!ctx.city?.town) return {};
  const { S, st, city } = ctx, load = async f => { const t = await new THREE.TextureLoader().loadAsync(DIR + f); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  let tb, tp; try { [tb, tp] = await Promise.all([load('banner.jpg'), load('poster.jpg')]); } catch (e) { console.warn('yafta: pictures missing'); return {}; }
  const Q = () => ctx.mods.find(m => m.Q)?.Q, time = { value: 0 };

  // ---- banners: printed on both sides, a sagging top edge, and a slow swell in the wind; all in one mesh
  const pos = [], uv = [], sway = [], idx = [], rope = [], NX = 28, NY = 5;
  for (const [bx, bz, axis, gap, y] of BANNERS) {
    const w = gap - 1.3, h = w / 4, at = (a, v, o) => axis === 'x' ? [bx + a, v, bz + o] : [bx + o, v, bz + a], sag = u => -.16 * (1 - (2 * u - 1) ** 2);
    for (const side of [1, -1]) { const s0 = pos.length / 3, dir = axis === 'x' ? side : -side;
      for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const u = i / NX, v = j / NY; pos.push(...at((u - .5) * w * dir, y + h / 2 - v * h + sag(u), side * .006)); uv.push(u, 1 - v); sway.push(axis === 'x' ? 0 : 1, sin(PI * u) * (.25 + .75 * v), bx + bz + u * 5 * dir); }
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = s0 + j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; idx.push(a, c, b, b, c, d); } }
    for (const e of [-1, 1]) for (const [v, k] of [[y + h / 2, .42], [y - h / 2, -.3]]) rope.push(...at(e * w / 2, v, 0), ...at(e * (gap / 2 + .1), v + k, 0));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aS', new THREE.Float32BufferAttribute(sway, 3)); g.setIndex(idx); g.computeVertexNormals();
  const cloth = new THREE.MeshStandardMaterial({ map: tb, roughness: .92, metalness: 0 });
  cloth.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aS; uniform float uT;\nfloat swell() { return aS.y * (.11 * sin(uT * 1.3 + aS.z) + .045 * sin(uT * 3.1 + aS.z * 2.3)); }')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (aS.x < .5) transformed.z += swell(); else transformed.x += swell();')
    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{ float k = aS.y * (.13 * cos(uT * 1.3 + aS.z) + .12 * cos(uT * 3.1 + aS.z * 2.3)); if (aS.x < .5) objectNormal.x -= k * objectNormal.z; else objectNormal.z -= k * objectNormal.x; objectNormal = normalize(objectNormal); }'); };
  const banners = new THREE.Mesh(g, cloth); banners.name = 'yafta-banners'; banners.receiveShadow = true; S.add(banners);
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rope, 3)); const ropes = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0x3a3128 })); ropes.name = 'yafta-ropes'; S.add(ropes);

  // ---- posters: paper pasted a little crooked, one corner lifting
  const PW = .78, PH = PW * 1.4, pp = [], pu = [], pi = [], list = POSTERS.map(([x, z, yaw], i) => { const nx = sin(yaw), nz = Math.cos(yaw), y = city.floor(x + nx, z + nz, 1) + 1.72, tilt = ((i * 37) % 11 - 5) * .011, s0 = pp.length / 3;
    for (let j = 0; j <= 4; j++) for (let k = 0; k <= 4; k++) { const a = (k / 4 - .5) * PW, b = (.5 - j / 4) * PH, A = a * Math.cos(tilt) - b * sin(tilt), B = a * sin(tilt) + b * Math.cos(tilt), lift = .035 + (j + k > 6 ? (j + k - 6) * .035 : 0); pp.push(x + nz * A + nx * lift, y + B, z - nx * A + nz * lift); pu.push(k / 4, 1 - j / 4); }
    for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) { const a = s0 + j * 5 + k; pi.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); }
    return { x: x + nx * .9, y: y - 1.72, z: z + nz * .9, i }; });
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(pu, 2)); pg.setIndex(pi); pg.computeVertexNormals();
  const posters = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ map: tp, roughness: .88, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); posters.name = 'yafta-posters'; posters.receiveShadow = true; S.add(posters);

  const have = () => { const q = Q(); return q ? Array.isArray(q.mem.yafta) ? q.mem.yafta : q.mem.yafta = [] : []; }; let t = 0;
  function find(p) {
    const q = Q(), h = have(); h.push(p.i); const n = h.length, all = n === list.length; q.mem.money = (q.mem.money ?? START) + (all ? ALL : PAY); q.save();
    ctx.burst(new THREE.Vector3(p.x, p.y + 1.6, p.z), 20, 3);
    if (all) q.say(rtl('المرشح فكّر… ووافق عليك'), 'All ' + n + ' posters found: +' + ALL + ' EGP', 6);
    else q.say(rtl('هو شافك'), 'Poster ' + n + ' of ' + list.length + ' · +' + PAY + ' EGP', 3);
    ctx.emit('poster', { id: p.i, n });
  }
  const api = { list, banners, posters,
    step(dt) { if ((t -= dt) > 0) return; t = .15; const q = Q(); if (!q || q.now) return; for (const p of list) if (hypot(st.x - p.x, st.z - p.z) < 1.7 && Math.abs(st.base + st.y - p.y) < 2 && !have().includes(p.i)) { find(p); break; } },
    draw(dt) { time.value += dt || 0; } };
  globalThis.KH_YAFTA = api; return api;
}
