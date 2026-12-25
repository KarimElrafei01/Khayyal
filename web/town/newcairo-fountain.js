// The dry fountains on the mall plaza: jets from stainless nozzles set in the paving, rising and collapsing in a
// choreography, breaking into drops that splash on a running film of water; he gets wet in them.
// One draw each for the hardware, the wet ground, the jet columns and all loose water. Nothing beyond 70 m, no extra passes.
import * as THREE from 'three';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { LIGHT } from './plan.js';
import { makeSoak, BODY } from './station-wash-soak.js';

const NI = 4, NJ = 5, X0 = 332, DX = 1.33, DZ = 1.2, MIDX = X0 + 1.5 * DX, CYCLE = 26;
const jx = i => X0 + i * DX, jz = (fz, j) => fz - 2.4 + j * DZ;
const fr = x => x - Math.floor(x), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hsh = x => fr(Math.sin(x * 91.3458) * 47453.5453);

// how high the jet (i, j) of pad k is asked to reach at time t; the same in the shaders below
function height(i, j, k, t) {
  const c = fr(t / CYCLE + k * .37) * CYCLE, id = i + j * NI + k * 23;
  if (c < 9) return (.25 + 1.35 * Math.pow(.5 + .5 * Math.sin(c * 2.1 - (i * .9 + j * .55)), 2)) * sm(0, .8, c);                     // waves
  if (c < 14.5) { const b = Math.floor(c * 1.6), h = hsh(id + b * 7.13); return h > .55 && fr(c * 1.6) < .62 ? .5 + 1.5 * fr(h * 13.7) : 0; }  // bursts
  if (c < 19.5) { const ring = Math.max(Math.abs(i - 1.5), Math.abs(j - 2) * .75); return (2.3 - ring * .55) * sm(14.5 + ring * .5, 15.6 + ring * .5, c) * (1 + .05 * Math.sin(t * 3 + id)); }   // all together
  return 0;                                                                                              // pause: it falls and drains
}
const GLSL = /* glsl */`
uniform float uTime;
float hh(float x){ return fract(sin(x * 91.3458) * 47453.5453); }
float height(float i, float j, float k, float t){
  float c = fract(t / ${CYCLE}. + k * .37) * ${CYCLE}., id = i + j * ${NI}. + k * 23.;
  if (c < 9.) { float s = .5 + .5 * sin(c * 2.1 - (i * .9 + j * .55)); return (.25 + 1.35 * s * s) * smoothstep(0., .8, c); }
  if (c < 14.5) { float b = floor(c * 1.6), h = hh(id + b * 7.13); return h > .55 && fract(c * 1.6) < .62 ? .5 + 1.5 * fract(h * 13.7) : 0.; }
  if (c < 19.5) { float ring = max(abs(i - 1.5), abs(j - 2.) * .75); return (2.3 - ring * .55) * smoothstep(14.5 + ring * .5, 15.6 + ring * .5, c) * (1. + .05 * sin(t * 3. + id)); }
  return 0.;
}
float h2(vec2 p){ vec3 a = fract(mod(p.xyx, 289.) * .1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
`;
// the colour of water lit from the evening sky, and from behind by the low sun
const LIT = /* glsl */`
uniform vec3 uSun, uFog; uniform vec2 uFogR;
vec3 waterLight(vec3 p){ vec3 v = normalize(p - cameraPosition); float back = max(dot(v, uSun), 0.);
  return vec3(.2, .3, .42) + vec3(1., .56, .24) * (pow(back, 5.) * 1.35 + pow(back, 40.) * 1.7 + .12) + vec3(1., .66, .34) * .35 * exp(-max(p.y - .15, 0.) * 3.5); }
vec4 haze(vec4 c, vec3 p){ float f = smoothstep(uFogR.x, uFogR.y, distance(p, cameraPosition)); return vec4(mix(c.rgb, uFog * c.a, f), c.a); }
`;
const OVER = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

export function makeFountain(pads, Y) {
  const group = new THREE.Group(); group.name = 'newcairo-fountain';
  const near = new THREE.Group(); near.visible = false; group.add(near);
  const fog = new THREE.Color(LIGHT.fog);
  const U = { uTime: { value: 0 }, uSun: { value: new THREE.Vector3(...LIGHT.sun).normalize() }, uFog: { value: fog }, uFogR: { value: new THREE.Vector2(LIGHT.fogNear, LIGHT.fogFar) },
    uPad: { value: pads.slice() }, uHero: { value: new THREE.Vector4(1e5, 0, 0, 0) }, uSteps: { value: Array.from({ length: 6 }, () => new THREE.Vector4(1e5, 0, -9, 0)) },
    uBody: { value: Array.from({ length: BODY }, () => new THREE.Vector4()) }, uWet: { value: new THREE.Vector4() } };
  const jets = []; pads.forEach((fz, k) => { for (let i = 0; i < NI; i++) for (let j = 0; j < NJ; j++) jets.push({ i, j, k, x: jx(i), z: jz(fz, j) }); });

  // ---- nozzles with their grates, the lamps beside them, the slot drains
  {
    const parts = [], col = (g, hex, glow = 0) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, c = new THREE.Color(hex), a = new Float32Array(n * 3), e = new Float32Array(n);
      for (let v = 0; v < n; v++) { a.set([c.r, c.g, c.b], v * 3); e[v] = glow; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(e, 1)); g.deleteAttribute('uv'); parts.push(g); };
    const flat = (r0, r1, x, z, y, hex, seg = 14, glow = 0) => col(new THREE.RingGeometry(r0, r1, seg).rotateX(-Math.PI / 2).translate(x, y, z), hex, glow);
    for (const t of jets) {
      flat(0, .15, t.x, t.z, Y + .0165, 0x191b1d);                                   // the well under the grate
      flat(.135, .17, t.x, t.z, Y + .026, 0xaeb4b8);                                 // stainless rim
      for (let b = -2; b <= 2; b++) col(new THREE.BoxGeometry(.012, .008, Math.sqrt(.135 ** 2 - (b * .05) ** 2) * 2).translate(t.x + b * .05, Y + .022, t.z), 0x8d9296);
      col(new THREE.CylinderGeometry(.02, .028, .035, 10).translate(t.x, Y + .032, t.z), 0xc3c7ca);
      for (const a of [.8, 3.9]) { const lx = t.x + Math.cos(a) * .24, lz = t.z + Math.sin(a) * .24; flat(0, .033, lx, lz, Y + .024, 0xffc37a, 10, 1); flat(.033, .048, lx, lz, Y + .025, 0x9aa0a4, 10); }
    }
    for (const fz of pads) for (const s of [-1, 1]) {
      const x = MIDX + s * 2.62;
      col(new THREE.PlaneGeometry(.09, 6.2).rotateX(-Math.PI / 2).translate(x, Y + .0175, fz), 0x0c0d0e);
      for (const e of [-.055, .055]) col(new THREE.BoxGeometry(.02, .008, 6.24).translate(x + e, Y + .022, fz), 0x9aa0a4);
    }
    const g = mergeGeometries(parts);
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .24, metalness: .75 });
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1., .6, .26) * vGlow * 2.6;');
    };
    const mesh = new THREE.Mesh(g, m); mesh.name = 'fountain-hardware'; mesh.receiveShadow = true; near.add(mesh);
  }

  // ---- the film on the paving: darkens it, ripples, mirrors sky, jets and him, runs to the drains
  {
    const g = mergeGeometries(pads.map(fz => new THREE.PlaneGeometry(6.8, 7.6).rotateX(-Math.PI / 2).translate(MIDX, Y + .019, fz)));
    const m = new THREE.ShaderMaterial({ uniforms: U, ...OVER, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      vertexShader: 'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */`
        uniform float uPad[3]; uniform vec4 uHero; varying vec3 vW; ${GLSL} ${LIT}
        vec3 sky(vec3 d){ float y = max(d.y, 0.), s = max(dot(d, uSun), 0.); vec3 c = mix(vec3(.82, .5, .3), vec3(.5, .33, .34), smoothstep(.0, .25, y)); c = mix(c, vec3(.17, .25, .46), smoothstep(.15, .7, y));
          return c + vec3(1., .66, .34) * (pow(s, 60.) * 2.2 + pow(s, 800.) * 8.); }
        void main(){
          vec2 q = vW.xz; float k = abs(q.y - uPad[0]) < 4.5 ? 0. : abs(q.y - uPad[1]) < 4.5 ? 1. : 2.; float fz = k < .5 ? uPad[0] : k < 1.5 ? uPad[1] : uPad[2];
          // a soft, ragged edge
          vec2 d = abs(q - vec2(${MIDX.toFixed(3)}, fz)) - vec2(2.6, 3.05);
          float edge = length(max(d, 0.)) + min(max(d.x, d.y), 0.) + (n2(q * 2.3) - .5) * .55 + (n2(q * 8.) - .5) * .18;
          float wet = smoothstep(.34, -.12, edge); if (wet < .004) discard;
          float i = clamp(floor((q.x - ${X0}.) / ${DX} + .5), 0., ${NI - 1}.), j = clamp(floor((q.y - fz + 2.4) / ${DZ} + .5), 0., ${NJ - 1}.);
          vec2 jp = vec2(${X0}. + i * ${DX}, fz - 2.4 + j * ${DZ}), r = q - jp; float rl = length(r);
          float H = height(i, j, k, uTime - .7), now = height(i, j, k, uTime - .15);
          // rings where the drops come down round each jet, and the water running outwards to the slots
          float h = 0.;
          if (H > .05 && rl < .75) for (int n = 0; n < 3; n++) { float fn = float(n), T = .55 + .13 * fn, c = floor(uTime / T + fn * .31), p = fract(uTime / T + fn * .31);
            float a = hh(c + fn * 7. + i + j * 5.) * 6.283, rr = .08 + .42 * hh(c * 3. + fn + j);
            float dd = length(r - vec2(cos(a), sin(a)) * rr), w = dd - p * .2;
            h += sin(w * 110.) * smoothstep(.035, 0., abs(w)) * (1. - p) * min(H, 1.) * .0016; }
          float side = sign(q.x - ${MIDX.toFixed(3)});
          h += (n2(vec2(q.x * 5. - side * uTime * .9, q.y * 8.)) - .5) * .0022 + (n2(q * 17. + uTime * vec2(.7, -.5)) - .5) * .0008;
          h += sin(rl * 70. - uTime * 15.) * exp(-rl * 8.) * .0022 * min(now, 1.);      // boiling round the nozzle
          mat2 J = mat2(dFdx(q), dFdy(q)); vec2 gr = vec2(dFdx(h), dFdy(h)); float det = J[0][0] * J[1][1] - J[1][0] * J[0][1];
          if (abs(det) > 1e-9) gr = vec2(J[1][1] * gr.x - J[0][1] * gr.y, -J[1][0] * gr.x + J[0][0] * gr.y) / det; else gr = vec2(0.);
          vec3 N = normalize(vec3(-gr.x, 1., -gr.y)), V = normalize(vW - cameraPosition), R = reflect(V, N); R.y = abs(R.y);
          float pool = smoothstep(.3, .7, n2(q * 1.4 + 3.));
          float F = .03 + .97 * pow(1. - clamp(dot(-V, N), 0., 1.), 4.);
          vec3 refl = sky(R);
          // the jet standing over its own reflection
          vec2 rh = R.xz; float t = dot(jp - q, rh) / max(dot(rh, rh), 1e-4);
          if (t > 0.) { float miss = length(q + rh * t - jp), y = R.y * t; refl += waterLight(vec3(jp.x, .6, jp.y)) * smoothstep(.09, .015, miss) * step(y, now) * step(.05, now) * 1.4; }
          // and him
          if (uHero.w > .1) { vec2 hp = uHero.xy - q; float th = dot(hp, rh) / max(dot(rh, rh), 1e-4);
            if (th > 0.) { float miss = length(q + rh * th - uHero.xy), y = R.y * th; refl = mix(refl, vec3(.012, .014, .02), smoothstep(.34, .2, miss) * step(y, uHero.w) * .85); } }
          float thin = mix(.45, 1., pool);
          vec3 c = refl * (F * .9 + .025) * thin;
          // warm lamps under the water
          float lamp = exp(-dot(r, r) * 14.) * (.1 + .3 * min(now, 1.4)) * (.8 + .4 * n2(q * 22. + uTime * 2.));
          c += vec3(1., .56, .2) * lamp * .55;
          float a = wet * (.3 + .26 * pool);
          gl_FragColor = haze(vec4(c * wet, a), vW);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const mesh = new THREE.Mesh(g, m); mesh.name = 'fountain-film'; mesh.renderOrder = 1; near.add(mesh);
  }

  // ---- the standing columns: a wobbling ribbon turned to the eye; water at height y left the nozzle a moment ago
  {
    const NS = 12, pos = [], idx = [], inst = [];
    for (let s = 0; s <= NS; s++) pos.push(-1, s / NS, 0, 1, s / NS, 0);
    for (let s = 0; s < NS; s++) { const a = s * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    for (const t of jets) inst.push(t.i, t.j, t.k, hsh(t.i * 3.1 + t.j * 7.7 + t.k * 13));
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.setAttribute('aJ', new THREE.InstancedBufferAttribute(new Float32Array(inst), 4)); g.instanceCount = jets.length;
    const m = new THREE.ShaderMaterial({ uniforms: U, ...OVER, side: THREE.DoubleSide,
      vertexShader: /* glsl */`
        attribute vec4 aJ; uniform float uPad[3]; uniform vec4 uHero; varying vec3 vW; varying vec4 vC; ${GLSL}
        void main(){
          float k = aJ.z, fz = k < .5 ? uPad[0] : k < 1.5 ? uPad[1] : uPad[2]; vec2 base = vec2(${X0}. + aJ.x * ${DX}, fz - 2.4 + aJ.y * ${DZ});
          // the tallest it has been asked for lately; then, up the column, whether water is really there
          float H = max(max(height(aJ.x, aJ.y, k, uTime), height(aJ.x, aJ.y, k, uTime - .2)), height(aJ.x, aJ.y, k, uTime - .42));
          float u = position.y, y = u * H, v0 = sqrt(19.6 * max(H, .05)), tau = (v0 - sqrt(max(v0 * v0 - 19.6 * y, 0.))) / 9.8;
          float was = height(aJ.x, aJ.y, k, uTime - tau), there = smoothstep(y * .75, y * 1.02 + .02, was) * step(.06, was);
          if (uHero.w > .1 && length(base - uHero.xy) < .3) there *= step(y, .95);      // it breaks on him
          vec2 wob = vec2(sin(y * 7. - uTime * 13. + aJ.w * 40.), cos(y * 5.3 - uTime * 11. + aJ.w * 70.)) * .022 * u + vec2(.1, .05) * u * u * H * .35;
          vec3 p = vec3(base.x + wob.x, .18 + y, base.y + wob.y);
          vec3 side = normalize(cross(vec3(0., 1., 0.), p - cameraPosition));
          float w = (.028 + .026 * u + .05 * smoothstep(.72, 1., u)) * (1. + .3 * sin(y * 17. - uTime * 22. + aJ.w * 9.));
          p += side * position.x * w;
          vW = p; vC = vec4(position.x, u, there, y);
          gl_Position = H < .06 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vW; varying vec4 vC; ${GLSL} ${LIT}
        void main(){
          float q = vC.x, u = vC.y, y = vC.w;
          float n = n2(vec2(q * 2.5, y * 9. - uTime * 17.)), n3 = n2(vec2(q * 7., y * 30. - uTime * 40.));
          float ragged = smoothstep(.25 + .7 * smoothstep(.55, 1., u), .6 + .4 * smoothstep(.55, 1., u), n * .65 + n3 * .35 + .28 * (1. - u));
          float shape = smoothstep(1., .55, abs(q) + (n - .5) * .5);
          float rim = smoothstep(.25, .85, abs(q));
          float a = shape * vC.z * (.22 + .34 * rim + .3 * smoothstep(.62, .9, n3)) * mix(1., ragged, .85) * (1. - smoothstep(.9, 1., u));
          if (a < .01) discard;
          float glint = smoothstep(.22, 0., abs(q - .38 - .1 * (n - .5))) * (.6 + n3);
          vec3 c = waterLight(vW) * (.55 + .45 * rim + .5 * n3) + vec3(1., .86, .66) * glint * .55;
          gl_FragColor = haze(vec4(c * a, a * .72), vW);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const mesh = new THREE.Mesh(g, m); mesh.name = 'fountain-columns'; mesh.frustumCulled = false; mesh.renderOrder = 6; near.add(mesh);
  }

  // ---- all loose water, one draw: 0 drops thrown by the jet, 1 splashes, 2 rings, 3 mist, 4 broken on him, 5 footsteps, 6 dripping off him
  let drops;
  {
    const P = [], J = [], r = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(977);
    const add = (type, a, b, c, t) => { P.push(a, b, c, type); J.push(t ? t.i : 0, t ? t.j : 0, t ? t.k : 0, r()); };
    for (const t of jets) { for (let n = 0; n < 30; n++) add(0, r(), r(), r(), t); for (let n = 0; n < 9; n++) add(1, r(), r(), r(), t); for (let n = 0; n < 3; n++) add(2, r(), r(), r(), t); for (let n = 0; n < 2; n++) add(3, r(), r(), r(), t); }
    for (let n = 0; n < 130; n++) add(4, r(), r(), r());
    for (let n = 0; n < 120; n++) add(5, n % 6, r(), r());
    for (let n = 0; n < 240; n++) add(6, n % BODY, r(), r());
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(P), 4)); g.setAttribute('aJ', new THREE.InstancedBufferAttribute(new Float32Array(J), 4)); g.instanceCount = P.length / 4;
    const m = new THREE.ShaderMaterial({ uniforms: U, ...OVER,
      vertexShader: /* glsl */`
        attribute vec4 aP, aJ; uniform float uPad[3]; uniform vec4 uHero, uSteps[6], uBody[${BODY}], uWet; uniform vec3 uSun; varying vec3 vW; varying vec4 vC; varying vec2 vQ; ${GLSL}
        void main(){
          int ty = int(aP.w + .5); float k = aJ.z, fz = k < .5 ? uPad[0] : k < 1.5 ? uPad[1] : uPad[2]; vec2 base = vec2(${X0}. + aJ.x * ${DX}, fz - 2.4 + aJ.y * ${DZ});
          vec3 p = vec3(0.), vel = vec3(0.); float size = .01, len = 0., al = 0., kind = 0.; vec2 wind = vec2(.34, .17);
          if (ty == 0) {                                // up out of the jet's head, over and down
            float L = 1.3, tt = uTime / L + aJ.w, cyc = floor(tt), t = fract(tt) * L, born = uTime - t;
            float H = height(aJ.x, aJ.y, k, born) * (.82 + .3 * aP.x), v0 = sqrt(19.6 * H), a = hh(cyc + aJ.w * 77.) * 6.283, sp = .08 + .42 * aP.y * aP.y;
            vel = vec3(cos(a) * sp + wind.x * t * .6, v0 - 9.8 * t, sin(a) * sp + wind.y * t * .6);
            p = vec3(base.x + cos(a) * sp * t + wind.x * t * t * .3, .18 + v0 * t - 4.9 * t * t, base.y + sin(a) * sp * t + wind.y * t * t * .3);
            float low = H * (.45 + .4 * aP.z);             // below this, going up, it is still inside the column
            al = H > .06 && p.y > .17 && (vel.y < 0. || p.y - .18 > low) ? .5 + .3 * aP.z : 0.;
            size = .005 + .011 * aP.z * aP.z; len = .014 * length(vel);
            if (uHero.w > .1 && length(p.xz - uHero.xy) < .27 && p.y < uHero.w + .15) al = 0.;
          } else if (ty == 1) {                         // hopping up where it lands
            float L = .28 + .22 * aP.x, tt = uTime / L + aJ.w, cyc = floor(tt), t = fract(tt) * L;
            float H = height(aJ.x, aJ.y, k, uTime - t - .6), a = hh(cyc + aJ.w * 31.) * 6.283, rr = (.05 + .34 * hh(cyc * 1.7 + aP.y * 9.)) * (.5 + .4 * min(H, 1.6));
            vec3 v = vec3(cos(a) * .7 * aP.y, .5 + 1.1 * aP.z * min(H, 1.4), sin(a) * .7 * aP.y);
            vel = v + vec3(0., -9.8 * t, 0.); p = vec3(base.x + cos(a) * rr, .175, base.y + sin(a) * rr) + v * t + vec3(0., -4.9 * t * t, 0.);
            al = H > .2 && p.y > .17 ? .7 * (1. - t / L) : 0.; size = .006 + .008 * aP.z; len = .009 * length(vel);
          } else if (ty == 2) {                         // the crown it leaves for a moment
            float L = .22 + .2 * aP.x, tt = uTime / L + aJ.w, cyc = floor(tt), f = fract(tt);
            float H = height(aJ.x, aJ.y, k, uTime - .65), a = hh(cyc + aJ.w * 13.) * 6.283, rr = (.06 + .34 * hh(cyc + aP.y)) * (.5 + .4 * min(H, 1.6));
            p = vec3(base.x + cos(a) * rr, .174, base.y + sin(a) * rr); size = .018 + .075 * f * aP.z; al = H > .25 ? .55 * (1. - f) * (1. - f) : 0.; kind = 2.;
          } else if (ty == 3) {                         // mist on the wind
            float L = 2.6 + 1.5 * aP.x, tt = uTime / L + aJ.w, f = fract(tt), t = f * L, H = height(aJ.x, aJ.y, k, uTime - t - .3);
            p = vec3(base.x + (aP.y - .5) * .3 + wind.x * t, .35 + H * (.45 + .5 * aP.z) - .08 * t, base.y + wind.y * t);
            size = .18 + .3 * f; al = H > .4 ? .1 * sin(f * 3.14159) * min(H, 1.4) : 0.; kind = 1.;
          } else if (ty == 4) {                         // a jet striking him
            float L = .24 + .3 * aP.x, tt = uTime / L + aJ.w, cyc = floor(tt), t = fract(tt) * L, a = hh(cyc + aJ.w * 61.) * 6.283;
            vec3 o = vec3(uWet.x + cos(a) * .12, .2 + uWet.z * (.4 + .6 * aP.y), uWet.y + sin(a) * .12), v = vec3(cos(a) * (.5 + 1.4 * aP.z), .4 + 1.6 * aP.y, sin(a) * (.5 + 1.4 * aP.z));
            vel = v + vec3(0., -9.8 * t, 0.); p = o + v * t + vec3(0., -4.9 * t * t, 0.); al = uWet.w > .5 && p.y > .17 ? .75 * (1. - t / L) : 0.; size = .007 + .012 * aP.z; len = .01 * length(vel);
          } else if (ty == 5) {                         // kicked up by his feet
            vec4 s = uSteps[int(aP.x + .5)]; float t = uTime - s.z, a = aP.y * 6.283;
            vec3 v = vec3(cos(a) * (.3 + .9 * aP.z), .5 + 1.5 * fract(aP.z * 7.), sin(a) * (.3 + .9 * aP.z)) * s.w;
            vel = v + vec3(0., -9.8 * t, 0.); p = vec3(s.x, .175, s.y) + v * t + vec3(0., -4.9 * t * t, 0.); al = t < .5 && p.y > .17 ? .65 * (1. - t * 2.) : 0.; size = .006 + .01 * fract(aP.y * 13.); len = .009 * length(vel);
          } else {                                      // running off him
            vec4 b = uBody[int(aP.x + .5)]; float T = .5 + aP.y * .9, t = fract(uTime / T + aP.z * 7.) * T, a = aJ.w * 6.283;
            vec3 o = b.xyz + vec3(cos(a), -.4, sin(a)) * b.w; p = o + vec3(0., -4.9 * t * t, 0.); vel = vec3(0., -9.8 * t - .01, 0.); size = .0055; len = .012 + .05 * t; al = p.y > .17 ? .55 * uWet.z / max(uWet.z, .01) * step(aJ.w, uHero.z) : 0.;
          }
          vec4 mv = viewMatrix * vec4(p, 1.);
          if (kind > 1.5) mv = viewMatrix * vec4(p + vec3(position.x, 0., position.y) * size, 1.);
          else { vec3 vv = (viewMatrix * vec4(vel, 0.)).xyz; vec2 ax = length(vv.xy) > .001 ? normalize(vv.xy) : vec2(0., 1.), sd = vec2(ax.y, -ax.x);
            float px = -mv.z * .0011; if (size < px) al *= size / px; float w = max(size, px); mv.xy += sd * position.x * w + ax * position.y * max(w, len); }
          al *= smoothstep(.5, 1.6, -mv.z) * (kind == 1. ? smoothstep(1., 3., -mv.z) : 1.);
          vW = p; vQ = position.xy; vC = vec4(kind, al, aJ.w, 0.);
          gl_Position = al < .006 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vW; varying vec4 vC; varying vec2 vQ; ${GLSL} ${LIT}
        void main(){
          float d = dot(vQ, vQ); if (d > 1.) discard;
          vec3 c = waterLight(vW); float a, cover;
          if (vC.x > 1.5) { float r = sqrt(d), s = n2(vec2(atan(vQ.y, vQ.x) * 4. + vC.z * 50., 1.)); a = smoothstep(.35 + .3 * s, .62 + .3 * s, r) * smoothstep(1., .85, r); cover = .5; }
          else if (vC.x > .5) { float n = n2(vQ * 2.2 + vC.z * 40. + uTime * .5); a = (1. - d) * (1. - d) * smoothstep(.15, .85, n) * 1.6; cover = .55;
            // a faint bow, only where the sun is at the back at the right angle
            float ang = degrees(acos(clamp(dot(normalize(vW - cameraPosition), -uSun), -1., 1.))), x = (ang - 40.) / 2.6;
            if (x > 0. && x < 1.) c += clamp(vec3(1.5) - abs(vec3(x) * 4. - vec3(3., 2., 1.)), 0., 1.) * .5 * sin(x * 3.14159); }
          else { a = smoothstep(1., .25, d) * (.45 + .55 * smoothstep(.1, .85, d)); c = c * (.75 + .5 * smoothstep(.2, .9, d)) + vec3(1., .85, .62) * smoothstep(.4, 0., length(vQ - vec2(-.3, .3))) * .7; cover = .6; }
          a *= vC.y;
          gl_FragColor = haze(vec4(c * a, a * cover), vW);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    drops = new THREE.Mesh(g, m); drops.name = 'fountain-drops'; drops.frustumCulled = false; drops.renderOrder = 7; near.add(drops);
  }

  // ---- once a frame, from the draw itself: the distance cut, and him
  const soak = makeSoak(group, U.uBody.value);
  let wet = 0, last = 0, stepAt = 0, sx = 0, sz = 0, frame = -1, actor = null, horse = null;
  const eye = new THREE.Vector3(), at = new THREE.Vector3();
  const anchor = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  anchor.name = 'fountain-clock'; anchor.frustumCulled = false; group.add(anchor);
  anchor.onBeforeRender = (renderer, scene, camera) => {
    if (renderer.info.render.frame === frame) return; frame = renderer.info.render.frame;
    const now = performance.now() / 1000 + (group.userData.shift || 0), dt = Math.min(.1, Math.max(0, now - last)); last = now;
    camera.getWorldPosition(eye);
    let d = 1e9; for (const fz of pads) d = Math.min(d, Math.hypot(Math.max(X0 - eye.x, 0, eye.x - X0 - 3 * DX), Math.max(Math.abs(eye.z - fz) - 3, 0)));
    near.visible = d < (near.visible ? 72 : 68);
    if (!actor) { const suit = scene.getObjectByName('suit'); if (suit) { actor = suit; while (actor.parent && actor.parent !== scene) actor = actor.parent; horse = scene.getObjectByName('Horse'); } }
    if (!actor) return;
    U.uTime.value = now;
    actor.getWorldPosition(at);
    const riding = !!horse?.visible && horse.parent && Math.hypot(horse.position.x - at.x, horse.position.z - at.z) < .6;
    let hit = 0, on = null;
    for (const fz of pads) if (Math.abs(at.z - fz) < 3.6 && at.x > X0 - .9 && at.x < X0 + 3 * DX + .9 && at.y < 1) on = fz;
    if (on !== null) {
      const k = pads.indexOf(on), i = Math.min(NI - 1, Math.max(0, Math.round((at.x - X0) / DX))), j = Math.min(NJ - 1, Math.max(0, Math.round((at.z - on + 2.4) / DZ)));
      const H = height(i, j, k, now - .1);
      if (H > .3 && Math.hypot(at.x - jx(i), at.z - jz(on, j)) < (riding ? .75 : .36)) { hit = 1; U.uWet.value.x = jx(i); U.uWet.value.y = jz(on, j); }
      // a splash at every step on the wet paving
      const moved = Math.hypot(at.x - sx, at.z - sz);
      if (moved > .7) { sx = at.x; sz = at.z; const s = U.uSteps.value[stepAt++ % 6]; if (moved < 3) s.set(at.x, at.z, now, riding ? 1.5 : 1); }
    }
    wet = hit ? Math.min(1, wet + dt * 1.6) : Math.max(0, wet - dt / 22);
    soak(Math.min(1, wet * 1.7), riding);
    U.uHero.value.set(at.x, at.z, Math.min(1, wet * 1.4), on !== null ? (riding ? 2.5 : 1.8) : 0);
    U.uWet.value.z = hit ? (riding ? 1.6 : 1.1) : .001; U.uWet.value.w = hit;
  };
  return group;
}
