// What moves in the tunnel: the lamella brushes (they spread as they spin and lie against the car), the cloth mitter
// curtain (it swings, then drags over the body) and the dryer's top blower.
import * as THREE from 'three';
import { Kit, T, Y, MID, CURTAIN_X, BRUSH_A, TOP_X, BRUSH_B, DRY_X, CARFN, NOISE, REFL, rng } from './station-wash-kit.js';

// instanced brushes. aPos: x along strip side (-1,1) | aK: kind (0 strip, 1 core, 2 turns with nothing, 3 reaches to the wall)
export const BRUSHES = [
  { x: BRUSH_A, side: -1, top: 0, group: 2 }, { x: BRUSH_A, side: 1, top: 0, group: 2 },
  { x: BRUSH_B, side: -1, top: 0, group: 2 }, { x: BRUSH_B, side: 1, top: 0, group: 2 },
  { x: TOP_X, side: 1, top: 1, group: 2 },
];
const H = 2.25;
export function makeBrushes(U, mod) {
  const pos = [], nor = [], A = [], col = [], idx = []; const r = rng(311);
  const v = (p, n, a, c) => { pos.push(...p); nor.push(...n); A.push(...a); col.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
  // lamellae: s 0..1 along the strip, angle, height, side; kind 0
  const RINGS = 34, PER = 26, SEG = 3, cA = new THREE.Color(0x0b2a86), cB = new THREE.Color(0x8e1018), cC = new THREE.Color(0x103c98);
  for (let j = 0; j < RINGS; j++) for (let i = 0; i < PER; i++) {
    const h = (j + .5 + (r() - .5) * .7) / RINGS * H, th = (i + (j % 2) * .5 + (r() - .5) * .5) / PER * Math.PI * 2;
    const c = (Math.floor((j / RINGS) * 4) % 2 ? cB : r() < .3 ? cC : cA).clone().multiplyScalar(.9 + r() * .2), len = .9 + r() * .2, base = pos.length / 3;
    for (let k = 0; k <= SEG; k++) for (const e of [-1, 1]) v([k / SEG, th, h], [0, 0, 1], [e, 0, len, r()], c);
    for (let k = 0; k < SEG; k++) { const a = base + k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const rigid = (g, color, kind) => { g = g.index ? g : g.clone(); const P = g.attributes.position, N = g.attributes.normal, base = pos.length / 3, c = new THREE.Color(color), n = P.count;
    for (let i = 0; i < n; i++) v([P.getX(i), P.getY(i), P.getZ(i)], [N.getX(i), N.getY(i), N.getZ(i)], [0, kind, 0, 0], c);
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i)); else for (let i = 0; i < n; i++) idx.push(base + i); };
  rigid(new THREE.CylinderGeometry(.13, .13, H, 14, 1, true).translate(0, H / 2, 0), 0x0b1c52, 1);
  for (const h of [-.02, H + .02]) rigid(new THREE.CylinderGeometry(.2, .2, .05, 16).translate(0, h, 0), 0x9aa0a8, 2);
  rigid(new THREE.CylinderGeometry(.04, .04, .3, 10).translate(0, H + .15, 0), 0xb8bdc2, 2);
  for (const p of mod.gearmotor) rigid(p.geo.clone().translate(0, H + .3, 0), p.o.color, 2);
  // the arm to the post: its far end (x=1) stays at the wall
  { const g = new THREE.BoxGeometry(1, .09, .09); g.translate(.5, H + .42, 0); rigid(g, 0x8f959b, 3); }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
  const N = BRUSHES.length, base = new Float32Array(N * 4), st = new Float32Array(N * 4);
  geo.setAttribute('iBase', new THREE.InstancedBufferAttribute(base, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('iSt', new THREE.InstancedBufferAttribute(st, 4).setUsage(THREE.DynamicDrawUsage)); geo.instanceCount = N;
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });   // Lambert: these cover many pixels many times over
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aA, iBase, iSt; uniform float uTime; varying vec3 vW; varying vec4 vB; vec3 bP, bN;` + CARFN)
      .replace('#include <beginnormal_vertex>', `
      { float spin = iSt.x, spread = iSt.y, isTop = iBase.w, side = iSt.z; int kind = int(aA.y + .5);
        vec3 lp; vec3 ln;             // x, z radial, y along the axis
        if (kind == 0) {
          float s = position.x, th = position.y + spin, h = position.z, L = .56 * aA.z;
          float lag = s * s * (1.15 * spread + .15);
          float ang = th - lag * sign(iSt.w + .5);
          float rad = .12 + s * L * (.42 + .62 * spread);
          float droop = s * s * L * (1. - spread) * (isTop > .5 ? 0. : 1.5) + s * s * (isTop > .5 ? .03 : .11);
          ang += sin(s * 5.5 + aA.w * 31.) * .11 * s; droop += sin(s * 7. + aA.w * 19.) * .022 * s;
          float fl = sin(uTime * 19. + aA.w * 40.) * .035 * spread * s;
          float bend = sin(s * 4. + aA.w * 11.) * .03 * s; vec3 rd = vec3(cos(ang), 0., sin(ang)), tg = vec3(-rd.z, 0., rd.x);
          float w = .028 * (1. - .82 * s * s * s * s) * (.75 + .5 * fract(aA.w * 5.7)) * aA.x;
          vec3 near = (isTop > .5 ? vec3(iBase.x + rd.x * rad, iBase.y + rd.z * rad, iBase.z - 1.125 + h) : iBase.xyz + rd * rad + vec3(0., h, 0.)) - cameraPosition; float lens = smoothstep(.35, .9, length(near)); rad *= lens; w *= lens * seeThrough(near + cameraPosition);
          lp = rd * rad + vec3(0., h - droop + fl, 0.) + vec3(0., 1., 0.) * w * (.6 + .4 * cos(aA.w * 7.)) + tg * (w * sin(aA.w * 13. + s * 2.5) * 1.2 + bend + w * s * 3.2 * spread);
          ln = normalize(rd + tg * sin(aA.w * 23. + s * 5.) * .22 + vec3(0., .4, 0.));
          vB = vec4(s, aA.x, 0., spread);
        } else { lp = position; ln = normal; if (kind == 1) { float c = cos(spin), q = sin(spin); lp.xz = mat2(c, q, -q, c) * lp.xz; ln.xz = mat2(c, q, -q, c) * ln.xz; } vB = vec4(0., 0., 1., kind == 1 ? 0. : 1.); }
        if (isTop > .5) {             // lying across the lane: axis along z
          bP = vec3(iBase.x + lp.x, iBase.y + lp.z, iBase.z - ${(H / 2).toFixed(3)} + lp.y); bN = vec3(ln.x, ln.z, ln.y);
          if (kind == 3) { bP = vec3(iBase.x + .15 + position.z, iBase.y + position.y - ${H.toFixed(2)} - .42, iBase.z + (position.x < .5 ? -1. : 1.) * ${(H / 2 + .3).toFixed(3)}); bN = vec3(normal.z, normal.y, normal.x); }
          if (kind == 0 || kind == 1) { vec2 c = carAt(bP.x); if (c.x > 0. && abs(bP.z - 45.8) < c.y + .03 && bP.y < c.x + .02) { float d = c.x + .02 - bP.y; bP.y = c.x + .02 + d * .04; bP.x += d * .55; vB.z = 2.; } }
        } else {
          bP = iBase.xyz + lp; bN = ln;
          if (kind == 3) { float wz = 45.8 + side * 2.02; bP = vec3(iBase.x + position.z, iBase.y + position.y, mix(iBase.z, wz, position.x)); bN = vec3(normal.z, normal.y, normal.x); }
          if (kind == 0 || kind == 1) { vec2 c = carAt(bP.x); float dz = (bP.z - 45.8) * side; if (c.x > 0. && bP.y < c.x + .03 && dz < c.y + .03) { float d = c.y + .03 - dz; bP.z = 45.8 + side * (c.y + .03 + d * .02); bP.x += d * .5; vB.z = 2.; } }
        }
        vW = bP; }
      vec3 objectNormal = bN;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = bP;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec4 vB; uniform float uTime;' + NOISE + REFL)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float bWet = 1., foam = 0.;
        if (vB.z < .5 || vB.z > 1.5) { float fuzz = wn(vW * 70.); diffuseColor.rgb *= (.1 + .9 * smoothstep(.15, .95, vB.x)) * (.85 + .25 * fuzz);
          foam = smoothstep(.7, .95, wn(vW * 7. + vec3(0., uTime * 1.5, 0.))) * step(.5, vB.w) * .35; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82, .86, .92), foam); }
        else if (vB.w < .5) diffuseColor.rgb *= .6 + .7 * wn(vW * 45.);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float d = min(length(vec2(vW.y - 3.4, vW.z - 43.8)), length(vec2(vW.y - 3.4, vW.z - 47.85)));
          totalEmissiveRadiance += diffuseColor.rgb * vec3(.6, .7, .85) * (.32 / (.8 + d * d * .4));
          vec3 V = normalize(vW - cameraPosition), wn3 = normalize((vec4(normal, 0.) * viewMatrix).xyz);
          vec3 R = reflect(V, wn3); totalEmissiveRadiance += vec3(.5, .62, .8) * pow(max(R.y * .8 + abs(R.z) * .5, 0.), 9.) * .3 * (.5 + wn(vW * 30.)); }`);
  };
  m.customProgramCacheKey = () => 'wash-brush';
  const mesh = new THREE.Mesh(geo, m); mesh.name = 'wash-brushes'; mesh.frustumCulled = false; mesh.receiveShadow = true;
  return { mesh, base: geo.attributes.iBase, st: geo.attributes.iSt, tris: idx.length / 3 * N };
}

export function makeCurtain(U) {
  // soaked cloth mitters: many narrow cupped strips in four rows, ragged ends, each a little twisted
  const pos = [], nor = [], col = [], idx = [], r = rng(97), SEG = 10;
  const cA = new THREE.Color(0x0a2670), cB = new THREE.Color(0x86101a), cC = new THREE.Color(0x0d6470);
  for (const [bx, len0, shift] of [[CURTAIN_X - .24, 1.55, 0], [CURTAIN_X - .08, 1.85, .5], [CURTAIN_X + .08, 1.95, .25], [CURTAIN_X + .24, 1.6, .75]])
    for (let i = 0; i < 44; i++) {
      const z = MID - 1.68 + (i + shift + (r() - .5) * .8) * .077, len = len0 + (r() - .5) * .36, w = .05 + r() * .03, ph = r() * 6.28, c = ((i / 7 | 0) % 2 ? cB : r() < .12 ? cC : cA).clone().multiplyScalar(.6 + r() * .55), base = pos.length / 3, tw = (r() - .5) * 2.2, cut = r() * .1;
      for (let k = 0; k <= SEG; k++) for (let e = -1; e <= 1; e++) { pos.push(bx, k / SEG * len - (k === SEG && e === 0 ? cut : k === SEG && e > 0 ? cut * .5 : 0), z + e * w / 2); nor.push(tw, ph, e); col.push(c.r, c.g, c.b); }
      for (let k = 0; k < SEG; k++) for (let j = 0; j < 2; j++) { const a = base + k * 3 + j; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec4 uHero; varying vec3 vW; varying vec2 vS; vec3 cP;' + CARFN)
      .replace('#include <beginnormal_vertex>', `
      { float s = position.y, t = s / 1.95, ph = normal.y, tw = normal.x, e = normal.z;
        float sw = sin(uTime * 1.7 + position.x * 9.) * .16 + sin(uTime * 2.6 + ph) * .02;
        float ang = tw * t + sin(uTime * 1.7 + ph) * .14 * t + sin(s * 3.5 + ph) * .25;
        float cup = (e == 0. ? .018 : -.006) * sin(s * 5. + ph * 2.) + (e == 0. ? .012 : 0.);
        float wide = .04 * seeThrough(vec3(position.x, ${(Y + 3.1).toFixed(2)} - s, position.z));
        cP = vec3(position.x + sw * t * t + sin(ang) * e * wide + cup + sin(s * 6. + ph) * .022 * t, ${(Y + 3.1).toFixed(2)} - s + abs(sw) * t * t * .12, position.z + (cos(ang) - 1.) * e * wide + e * (wide - .034) + sin(s * 4.3 + ph * 3.) * .018 * t);
        for (int i = 0; i < 2; i++) { vec2 c = carAt(cP.x); if (c.x > 0. && abs(cP.z - 45.8) < c.y && cP.y < c.x + .025) { float d = c.x + .025 - cP.y; cP.y = c.x + .025 + fract(ph) * .03; cP.x += d * .94; } }
        if (uHero.w > .5) { vec2 d = cP.xz - uHero.xy; float l = length(d); if (l < .42 && cP.y < uHero.z + .06) cP.xz = uHero.xy + d / max(l, .01) * .42; }
        { vec3 q = cP - cameraPosition; float lens = smoothstep(.5, 1.2, length(q)); cP.z -= e * .034 * (1. - lens); if (lens < 1.) cP.y = mix(max(cP.y, ${(Y + 3.05).toFixed(2)}), cP.y, lens); }
        vW = cP; vS = vec2(t, e); }
      vec3 objectNormal = normalize(vec3(1., .12, normal.z * .7 + sin(position.y * 4. + normal.y) * .25));`)
      .replace('#include <begin_vertex>', 'vec3 transformed = cP;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec2 vS; uniform float uTime; float kH, kFoam;' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float pile = wn(vec3(vW.x * 90., vW.y * 90., vW.z * 90.)), fold = wn(vec3(vW.z * 42., vW.y * 2.5, vW.x * 9.)), sheet = smoothstep(.55, .85, wn(vW * vec3(20., 3., 20.) + vec3(0., uTime * 1.3, 0.)));
          kFoam = smoothstep(.7, .9, wn(vW * vec3(26., 12., 26.) + vec3(0., uTime * .8, 0.)) * .7 + pile * .3) * smoothstep(.35, .95, vS.x);
          diffuseColor.rgb *= (.55 + .55 * fold + .3 * pile) * (1. - .35 * smoothstep(.55, 1., vS.x)) * (1. - .25 * abs(vS.y));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.7, .74, .8), kFoam * .6);
          kH = fold * .012 + pile * .0022 + sheet * .002; }`)
      .replace('#include <normal_fragment_maps>', `
      { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); float hx = dFdx(kH), hy = dFdy(kH);
        vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1); if (abs(det) > 1e-10) normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2)); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float d = min(length(vec2(vW.y - 3.3, vW.z - 43.8)), length(vec2(vW.y - 3.3, vW.z - 47.85))); totalEmissiveRadiance += diffuseColor.rgb * vec3(.6, .68, .8) * (.45 / (.8 + d * d * .4));
          vec3 V = normalize(vW - cameraPosition), R = reflect(V, normalize((vec4(normal, 0.) * viewMatrix).xyz)); totalEmissiveRadiance += vec3(.55, .66, .85) * pow(max(R.y * .7 + abs(R.z) * .55, 0.), 18.) * .4 * (1. - kFoam); }`);
  };
  m.customProgramCacheKey = () => 'wash-curtain';
  const mesh = new THREE.Mesh(g, m); mesh.name = 'wash-curtain'; mesh.frustumCulled = false; mesh.receiveShadow = true;
  return { mesh, tris: idx.length / 3 };
}

// the top blower: two volutes and their duct on a bar that rides over the roof line
export function makeDryBar(mod, material) {
  const K = new Kit(), M = new THREE.Matrix4();
  for (const z of [-.78, .78]) { M.makeRotationY(Math.PI / 2).setPosition(DRY_X, .42, MID + z); for (const p of mod.blower) K.add(p.geo, p.o, M); }
  K.box(DRY_X - .11, DRY_X + .11, .06, .24, MID - 1.45, MID + 1.45, { color: 0x1557b8, rough: .3, metal: .25, r: .07 }); K.box(DRY_X - .05, DRY_X + .05, -.02, .07, MID - 1.3, MID + 1.3, { color: 0x0e0f11, rough: .5, type: T.rubber, r: .03 });
  for (const z of [-1.1, -.37, .37, 1.1]) K.box(DRY_X - .12, DRY_X + .12, .05, .25, MID + z - .012, MID + z + .012, { color: 0xc4c8cc, rough: .25, metal: 1, type: T.steel });
  K.box(DRY_X - .03, DRY_X + .03, .66, .74, MID - 1.9, MID + 1.9, { color: 0xa7adb2, rough: .45, metal: .9, type: T.galv });
  for (const z of [-1.5, 1.5]) { K.box(DRY_X - .02, DRY_X + .02, .15, .7, MID + z - .02, MID + z + .02, { color: 0xa7adb2, rough: .45, metal: .9 }); }
  const mesh = new THREE.Mesh(K.geometry(), material); mesh.name = 'wash-drybar'; mesh.position.y = Y + 2.2; return mesh;
}
