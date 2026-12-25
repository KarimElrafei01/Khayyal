// The cars that go through the wash: the city's good models, each one body-and-wheels mesh plus its glass, with a dirt,
// foam and wet state that follows where each part of the body has been.
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { parseTextured } from './cars-textured.js';
import { Y, ARCH, BRUSH_A, BRUSH_B, DRY_X, NOISE, REFL, BINS, NZ } from './station-wash-kit.js';

export const MODELS = ['suv', 'exec', 'crossover', 'coupe'];   // the newer cars, as befits New Cairo
const f = v => v.toFixed(2);

function plain(g, wheel) {
  const n = g.attributes.position.count, out = new THREE.BufferGeometry(), src = g.attributes.color, col = new Float32Array(n * 3), w = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { col[i * 3] = src.getX(i); col[i * 3 + 1] = src.getY(i); col[i * 3 + 2] = src.getZ(i); if (wheel) w.set(wheel, i * 4); }
  for (const k of ['position', 'normal', 'uv', 'aux']) out.setAttribute(k, g.attributes[k]);
  out.setAttribute('color', new THREE.BufferAttribute(col, 3)); out.setAttribute('aWheel', new THREE.BufferAttribute(w, 4)); return out;
}
// number plates: cream with the blue band, built as vertex colour (aux.z = 1: no paint map)
function plates(info, list) {
  const out = [];
  for (const p of list) for (const [dy, h, c, lift] of [[-p.h * .16, p.h * .68, [.72, .73, .72], 0], [p.h * .34, p.h * .32, [.02, .12, .45], 0], [-p.h * .18, p.h * .28, [.03, .03, .03], .002]]) {
    const g = new THREE.PlaneGeometry(lift ? p.w * .7 : p.w, h).toNonIndexed(); g.rotateY(p.ry); g.translate(p.x, p.y + dy, p.z + (p.ry ? -lift : lift));
    const n = g.attributes.position.count, col = new Float32Array(n * 3), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { col.set(c, i * 3); a.set([0, 0, 1], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aux', new THREE.BufferAttribute(a, 3)); out.push(plain(g));
  }
  return out;
}
function assemble(parsed, info) {
  const list = [plain(parsed.body)]; if (parsed.lamps) list.push(plain(parsed.lamps));
  for (const w of info.wheels) { const g = parsed.wheelGeo.clone(); if (w.x < 0) g.rotateY(Math.PI); g.translate(w.x, w.y, w.z); list.push(plain(g, [w.x, w.y, w.z, w.z > 0 ? 2 : 1])); }
  if (parsed.plates) list.push(...plates(info, parsed.plates));
  const body = mergeGeometries(list, false); body.computeBoundingSphere(); body.boundingSphere.radius += .2;
  return { body, glass: parsed.glass, mats: parsed.mats };
}

export async function loadCars() {
  const L = new GLTFLoader(), base = new URL('../city/models/', import.meta.url).href;
  return (await Promise.all(MODELS.map(async id => {
    try {
      const [info, near, far] = await Promise.all([fetch(base + id + '.json').then(r => r.json()), L.loadAsync(base + id + '.glb'), L.loadAsync(base + id + '-far.glb')]);
      const hi = assemble(parseTextured(near), info); let lo = hi;
      try { const p = parseTextured(far, true); if (p.body && p.wheelGeo) lo = assemble(p, info); } catch (e) { console.warn('wash far car', id, String(e).slice(0, 100)); }
      // how high and how wide the body is along its length: the brushes, cloth and water follow this
      const top = new Float32Array(BINS), hw = new Float32Array(BINS), P = parsed => parsed.body.attributes.position, A = hi.body.attributes.aWheel, pos = P(hi);
      for (let i = 0; i < pos.count; i++) { const x = Math.abs(pos.getX(i)), y = pos.getY(i), z = pos.getZ(i), b = Math.max(0, Math.min(BINS - 1, Math.round((z / info.length + .5) * (BINS - 1))));
        if (x < .55) top[b] = Math.max(top[b], y); if (y < .95 && A.getW(i) < .5) hw[b] = Math.max(hw[b], x); }
      for (let i = 0; i < BINS; i++) { if (!top[i]) top[i] = top[i - 1] || .7; if (!hw[i]) hw[i] = hw[i - 1] || .6; }
      for (const a of [top, hw]) { const c = a.slice(); for (let i = 0; i < BINS; i++) a[i] = Math.max(c[i], (c[Math.max(0, i - 1)] + c[i] + c[Math.min(BINS - 1, i + 1)]) / 3); }
      return { id, info, hi, lo, top, hw };
    } catch (e) { console.warn('wash car missing', id, String(e).slice(0, 160)); return null; }
  }))).filter(Boolean);
}

const STAGES = /* glsl */`
uniform vec4 uProg;                    // where the car's middle has got to along the tunnel, wetness left, dirt, time
float cFoam, cDirt, cWet, cMask, cH;
void washState(vec3 o, vec3 on){
  float n = wn(o * 3.1), xf = uProg.x + o.z;
  float soap = smoothstep(-.3, .35, xf - ${f(ARCH[1])} + (n - .5) * .9);
  float rinse = smoothstep(-.2, .45, xf - ${f(ARCH[2])} + (o.y - 1.) * .6 + (wn(o * vec3(9., 2., 9.)) - .5) * .9);
  cFoam = soap * (1. - rinse);
  cDirt = uProg.z * (1. - .2 * soap - .5 * smoothstep(-.3, .5, xf - ${f(BRUSH_A)} + (n - .5) * .6) - .3 * smoothstep(-.3, .4, xf - ${f(BRUSH_B)}));
  cWet = smoothstep(-.15, .3, xf - ${f(ARCH[0])} + (n - .5) * .5) * (1. - .55 * smoothstep(-.3, .5, xf - ${f(DRY_X)} + (o.y - 1.) * .5 + (n - .5) * 1.2)) * uProg.y;
  // foam: thick on what faces up, sliding down the flanks in ragged curtains
  if (cFoam < .02) { cMask = 0.; cH = 0.; return; }
  float t = uProg.w, a = wn(vec3(o.x * 5., o.y * 3.2 + t * .55, o.z * 5.)), b = wn(vec3(o.x * 16., o.y * 9. + t * 1.1, o.z * 16.));
  float lumps = a * .62 + b * .38 + .2 * max(on.y, 0.) - .06 * smoothstep(.9, .3, o.y);
  float run = smoothstep(.55, .8, wn(vec3(o.x * 17., o.y * 2.2 + t * .9, o.z * 17.))) * (1. - abs(on.y));
  float thick = smoothstep(1. - cFoam * .6, 1.22 - cFoam * .6, lumps + .12 * run);
  vec3 bq = o * 75.; float bub = smoothstep(.15, .5, length(fract(bq + wn(bq * .5)) - .5));
  cMask = clamp(thick * (.75 + .25 * bub) + cFoam * (.16 + .3 * run) * smoothstep(.3, .6, b), 0., 1.) * step(.02, cFoam);
  cH = cMask * (.004 + .01 * b + .004 * bub);
}
// sheets and rivulets pouring off while the water is on it
float washFlow(vec3 o, vec3 on){
  float side = 1. - abs(on.y), along = abs(on.x) > abs(on.z) ? o.z : o.x, t = uProg.w;
  float sheet = wn(vec3(along * 7., o.y * 2.2 + t * 2.4, 5.)) * .65 + wn(vec3(along * 19., o.y * 5. + t * 3.6, 9.)) * .35;
  float top = wn(vec3(o.x * 6., o.z * 6. + t * 1.3, t * 1.7));
  return mix(smoothstep(.55, .8, top), smoothstep(.5, .78, sheet), smoothstep(.2, .7, side));
}
// beads on the flat panels, runs down the sides
float washBeads(vec3 o, vec3 on){
  if (cWet < .02) return 0.;
  vec2 q = abs(on.y) > .6 ? o.xz : vec2(abs(on.x) > abs(on.z) ? o.z : o.x, o.y);
  vec2 c = q * 46., i = floor(c); float h = wh(vec3(i, 3.)); vec2 d = fract(c) - .25 - .5 * vec2(wh(vec3(i, 7.)), wh(vec3(i, 9.)));
  float bead = smoothstep(.28, .08, length(d)) * step(.55, h);
  float run = smoothstep(.72, .9, wn(vec3(q.x * 24., q.y * 3. + uProg.w * 1.7, 2.))) * step(abs(on.y), .6);
  return bead * .0022 + run * .003 + washFlow(o, on) * .006;
}
`;
const BUMP = (h, n) => `{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); float hx = dFdx(${h}), hy = dFdy(${h});
  vec3 r1 = cross(py, ${n}), r2 = cross(${n}, px); float det = dot(px, r1); if (abs(det) > 1e-10) ${n} = normalize(abs(det) * ${n} - sign(det) * (hx * r1 + hy * r2)); }`;

function patch(mat, U, glass) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      ${glass ? '' : 'attribute vec3 aux; attribute vec4 aWheel;'} uniform vec3 uRoll; varying vec3 vOP, vON, vAux, vWp, vWn;`)
      .replace('#include <beginnormal_vertex>', glass ? '#include <beginnormal_vertex>\nvON = objectNormal;' : `#include <beginnormal_vertex>
        mat3 wm = mat3(1.);
        if (aWheel.w > .5) { float c = cos(uRoll.x), s = sin(uRoll.x); wm = mat3(1., 0., 0., 0., c, s, 0., -s, c);
          if (aWheel.w > 1.5) { float a = cos(uRoll.y), b = sin(uRoll.y); wm = mat3(a, 0., -b, 0., 1., 0., b, 0., a) * wm; } }
        objectNormal = wm * objectNormal; vON = objectNormal;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${glass ? 'vAux = vec3(0.);' : 'if (aWheel.w > .5) transformed = wm * (transformed - aWheel.xyz) + aWheel.xyz; vAux = aux;'}
        vOP = transformed; vWp = (modelMatrix * vec4(transformed, 1.)).xyz; vWn = mat3(modelMatrix) * vON;`);
    let s = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP, vON, vAux, vWp, vWn; uniform vec3 uRoll; uniform vec3 uTint;' + NOISE + REFL + STAGES);
    if (!glass) s = s.replace('#include <map_fragment>', '{ vec4 sd = texture2D(map, vMapUv); diffuseColor *= mix(sd, vec4(1.), clamp(vAux.z, 0., 1.)); }');
    s = s.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 on = normalize(vON); washState(vOP, on);
      ${glass ? '' : 'diffuseColor.rgb *= mix(vec3(1.), uTint, vAux.x);'}
      float dn = wn(vOP * 4.) * .6 + wn(vOP * 23.) * .4;
      float dust = cDirt * clamp(.35 + .65 * smoothstep(1.05, .3, vOP.y) + .4 * max(on.y, 0.) + (dn - .55) * .8 + .25 * smoothstep(-1.6, -2.3, vOP.z), 0., 1.);
      float spots = cDirt * smoothstep(.72, .84, wn(vOP * 31.)) * smoothstep(1.1, .2, vOP.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .24, .14) * (.7 + .6 * dn), clamp(dust * ${glass ? '.45' : '.62'} + spots * .7, 0., .85));
      ${glass ? 'diffuseColor.a = clamp(diffuseColor.a + dust * .28, 0., 1.);' : 'diffuseColor.rgb *= 1. - .16 * cWet * (1. - vAux.x * .6);'}
      // foam, faintly coloured as it was sprayed
      float tone = wn(vOP * 1.9 + 7.);
      vec3 foamCol = mix(mix(vec3(.93, .72, .82), vec3(.7, .86, .96), smoothstep(.35, .55, tone)), vec3(.96, .93, .76), smoothstep(.62, .75, tone));
      foamCol = mix(foamCol, vec3(.93, .95, .97), .45) * (.82 + .3 * wn(vOP * 60.));
      diffuseColor.rgb = mix(diffuseColor.rgb, foamCol * .86, cMask * .96);
      diffuseColor.a = mix(diffuseColor.a, 1., cMask * .93);`);
    s = s.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = clamp(mix(roughnessFactor, roughnessFactor * .35, cWet) + cDirt * .45, .03, 1.); roughnessFactor = mix(roughnessFactor, .6, cMask);`);
    s = s.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      float wsH = cH + washBeads(vOP, on) * cWet * (1. - cMask);
      ${BUMP('wsH', 'normal')}`);
    s = s.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float L = vAux.y;
        if (L > .5 && L < 1.5) totalEmissiveRadiance += vec3(1., .92, .72) * .5 * (1. - cMask);
        else if (L > 1.5 && L < 2.5) totalEmissiveRadiance += vec3(1., .04, .02) * (.15 + 2.2 * uRoll.z) * (1. - cMask * .7);
        { vec3 V = normalize(vWp - cameraPosition), N = normalize((vec4(normal, 0.) * viewMatrix).xyz), R = reflect(V, N);   // wet lacquer picks up the evening sky
          float F = .04 + .96 * pow(1. - clamp(dot(-V, N), 0., 1.), 4.);
          vec3 sky = mix(vec3(.1, .075, .055), mix(vec3(1., .52, .24), vec3(.3, .4, .7), smoothstep(.05, .5, R.y)), smoothstep(-.06, .05, R.y));
          totalEmissiveRadiance += sky * (F * .9 + .03) * cWet * (1. - cMask) * (1. - cDirt); }
        float inside = smoothstep(339.8, 341.6, vWp.x) * smoothstep(356.2, 354.6, vWp.x) * step(43.3, vWp.z) * step(vWp.z, 48.3);
        if (inside > 0.) { vec3 V = normalize(vWp - cameraPosition), N = normalize((vec4(normal, 0.) * viewMatrix).xyz), R = reflect(V, N);
          totalEmissiveRadiance += vec3(.42, .55, .72) * washFlow(vOP, on) * cWet * inside * (.16 + .5 * pow(1. - clamp(dot(-V, N), 0., 1.), 3.));
          float F = .06 + .94 * pow(1. - clamp(dot(-V, N), 0., 1.), 4.);
          totalEmissiveRadiance += washRefl(vWp, R) * inside * (1. - cMask) * (1. - cDirt) * (F * .9 + .06) * (.55 + .7 * cWet);
          float d = min(length(vec2(vWp.y - 3.25, vWp.z - 43.8)), length(vec2(vWp.y - 3.25, vWp.z - 47.85)));
          totalEmissiveRadiance += diffuseColor.rgb * vec3(.55, .66, .82) * (.55 / (.8 + d * d * .5)) * inside * (.6 + .4 * max(N.y, 0.) + cMask * .5);
          vec3 tint = vec3(.05, .45, 1.) / (1. + 5. * pow(vWp.x - 341.9, 2.)) + vec3(1., .12, .5) / (1. + 5. * pow(vWp.x - 342.9, 2.)) + vec3(.08, .6, 1.) * .6 / (1. + 5. * pow(vWp.x - 351.55, 2.)) + vec3(.55, .2, 1.) / (1. + 5. * pow(vWp.x - 352.7, 2.));
          totalEmissiveRadiance += tint * (diffuseColor.rgb * .5 + .03) * .5; }
      }`);
    sh.fragmentShader = s;
  };
  mat.customProgramCacheKey = () => glass ? 'wash-carglass' : 'wash-carbody';
  return mat;
}

export function makeCar(model, tint) {
  const U = { uNz: NZ, uProg: { value: new THREE.Vector4(0, 1, 1, 0) }, uRoll: { value: new THREE.Vector3() }, uTint: { value: new THREE.Color(tint) } };
  const m = model.hi.mats.paint, an = t => { if (t) t.anisotropy = 8; return t; };
  const body = patch(new THREE.MeshStandardMaterial({ map: an(m.map), normalMap: an(m.normalMap), roughnessMap: an(m.roughnessMap), metalnessMap: an(m.metalnessMap), vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide }), U, false);
  if (m.normalScale) body.normalScale.copy(m.normalScale);
  const glass = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .05, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 1.5 }), U, true);
  const group = new THREE.Group(); group.name = 'wash-car';
  const b = new THREE.Mesh(model.hi.body, body); b.castShadow = b.receiveShadow = true; group.add(b);
  const g = new THREE.Mesh(model.hi.glass, glass); g.renderOrder = 2; group.add(g);
  let near = true;
  return { group, U, model, lod(hi) { if (hi === near) return; near = hi; const s = hi ? model.hi : model.lo; b.geometry = s.body; if (s.glass) g.geometry = s.glass; } };
}
