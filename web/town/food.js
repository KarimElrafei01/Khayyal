// The corniche food carts: hommos el sham, grilled corn, roasted sweet potato.
// makeFood(group, carts, { test }) -> { group, update(dt, time, hero), carts, item(name), emit(pos, strength, kind) }
// carts = [{ kind: 'hommos'|'corn'|'potato', x, z, yaw, y? }]; yaw turns the model's +z (customer side) to the customer.
// Models web/city/models/food-*.glb (nodes vendor, customer, serve, smoke*); a missing file is left out, the rest still works.
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { ground, LIGHT } from './plan.js';

const DIR = '/web/city/models/', NEAR = 24, GONE = 170;
export const ITEMS = { hommos: ['hommos-cup'], corn: ['corn', 'corn-half', 'corn-half2', 'corn-core'], potato: ['potato', 'potato-half', 'potato-half2', 'potato-skin'] };
const NODES = { vendor: [0, 0, -.75], customer: [0, 0, 1.0], serve: [.1, 1.05, .42] };

// ---- loading; materials with the same name and atlas are shared between the files
const shared = new Map();
function share(root) {
  root.traverse(o => { if (!o.isMesh) return; const m = o.material, k = [m.name, m.map?.name || m.map?.source?.data?.src || '', m.color.getHex(), m.transparent, m.emissive?.getHex()].join('|'); const s = shared.get(k); if (s) o.material = s; else { shared.set(k, m); if (m.map) m.map.anisotropy = 4; } });
}
async function load(loader, name) {
  try { const url = DIR + 'food-' + name + '.glb', r = await fetch(url); if (!r.ok) return null; const g = await loader.parseAsync(await r.arrayBuffer(), DIR); share(g.scene); return g.scene; } catch (e) { console.warn('food: ' + name + ': ' + e.message); return null; }
}

// ---- steam, smoke and the small warm glows: one instanced draw call, premultiplied (alpha 0 = additive light)
const SLOTS = 16, PER = 12;
function makeAir() {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  const id = new Float32Array(SLOTS * PER * 2); for (let s = 0; s < SLOTS; s++) for (let i = 0; i < PER; i++) id.set([s, (i + Math.random() * .6) / PER], (s * PER + i) * 2);
  g.setAttribute('aId', new THREE.InstancedBufferAttribute(id, 2)); g.instanceCount = SLOTS * PER;
  const E = Array.from({ length: SLOTS }, () => new THREE.Vector4()), K = new Float32Array(SLOTS);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uT: { value: 0 }, uSun: { value: new THREE.Vector3(...LIGHT.sun).normalize() } }]),
    vertexShader: `attribute vec2 aId; uniform vec4 uE[${SLOTS}]; uniform float uK[${SLOTS}]; uniform float uT; uniform vec3 uSun; varying vec2 vU, vS; varying vec4 vI;
#include <fog_pars_vertex>
void main(){ int s = int(aId.x + .5); vec4 e = uE[s]; float k = uK[s], ph = aId.y, rnd = fract(ph * 37.31 + aId.x * .73);
  bool glow = k > 2.5; float smoke = k > .5 && k < 1.5 ? 1. : 0., hand = k > 1.5 && k < 2.5 ? 1. : 0.;
  float t = glow ? 0. : fract(uT * mix(mix(.55, .32, smoke), .8, hand) + ph);
  vec3 p = e.xyz; float size, a;
  if (glow) { float fl = .72 + .28 * sin(uT * (7. + rnd * 9.) + ph * 40.) * sin(uT * 3.1 + rnd * 9.); size = e.w * (ph < .09 ? 1. : 0.); a = fl; }
  else { float h = mix(mix(.55, 1.5, smoke), .2, hand); p.y += t * h; float w = t * mix(mix(.10, .38, smoke), .04, hand);
    p.x += sin(uT * 1.3 + ph * 23.) * w + t * t * mix(.05, .35, smoke) * (1. - hand); p.z += cos(uT * 1.1 + ph * 31.) * w;
    size = mix(mix(.13, .16, smoke), .03, hand) + t * mix(mix(.26, .65, smoke), .085, hand);
    a = smoothstep(0., .14, t) * (1. - t) * mix(mix(.72, .55, smoke), .55, hand) * min(e.w, 1.); if (e.w <= 0.) size = 0.; }
  vec4 mv = viewMatrix * vec4(p, 1.); float ang = rnd * 6.28 + t * (rnd - .5) * 3.; vec2 c = position.xy; if (!glow) c = mat2(cos(ang), sin(ang), -sin(ang), cos(ang)) * c;
  mv.xy += c * size; gl_Position = projectionMatrix * mv; vU = uv; vS = (viewMatrix * vec4(uSun, 0.)).xy; vI = vec4(a, k, rnd, position.x);
  vS = vec2(dot(position.xy, vS), dot(position.xy, position.xy));
  vec4 mvPosition = mv;
  #include <fog_vertex>
}`,
    fragmentShader: `varying vec2 vU, vS; varying vec4 vI;
#include <fog_pars_fragment>
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
void main(){ vec2 u = vU - .5; float r = length(u) * 2.; float k = vI.y;
  if (k > 2.5) { float g = pow(max(0., 1. - r), 2.6) * vI.x; gl_FragColor = vec4(vec3(1., .46, .13) * g * .9, 0.); return; }
  float d = n(u * 5. + vI.z * 20.) * .65 + n(u * 11. - vI.z * 7.) * .35, a = smoothstep(1., .15, r + (d - .5) * .7) * (.45 + d * .8) * vI.x;
  if (a < .004) discard;
  vec3 c = k > .5 && k < 1.5 ? mix(vec3(.16, .14, .14), vec3(.72, .56, .42), clamp(.45 + vS.x * 1.6, 0., 1.)) : mix(vec3(.55, .52, .52), vec3(1.25, 1.05, .85), clamp(.5 + vS.x * 1.6, 0., 1.));
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
  gl_FragColor.rgb *= gl_FragColor.a;
}` });
  m.uniforms.uE = { value: E }; m.uniforms.uK = { value: K };
  const mesh = new THREE.Mesh(g, m); mesh.name = 'food-air'; mesh.frustumCulled = false; mesh.renderOrder = 3;
  return { mesh, E, K, time: m.uniforms.uT };
}

export async function makeFood(group, list, opts = {}) {
  const loader = new GLTFLoader(), root = new THREE.Group(); root.name = 'food'; group.add(root);
  const names = [...new Set(list.map(c => c.kind))].flatMap(k => ['cart-' + k, 'cart-' + k + '-lo', ...ITEMS[k]]);
  const files = Object.fromEntries(await Promise.all(names.map(async n => [n, await load(loader, n)])));
  const air = makeAir(); root.add(air.mesh);
  let slot = 1; // slot 0 belongs to the item in the hand
  const carts = [], flick = new Set();
  for (const c of list) {
    const y = c.y ?? ground(c.x, c.z), near = files['cart-' + c.kind]?.clone() || new THREE.Group(), lo = files['cart-' + c.kind + '-lo']?.clone() || near.clone();
    const lod = new THREE.LOD(); lod.addLevel(near, 0); lod.addLevel(lo, NEAR); lod.addLevel(new THREE.Group(), GONE); lod.position.set(c.x, y, c.z); lod.rotation.y = c.yaw; root.add(lod); lod.updateMatrixWorld(true);
    near.traverse(o => { if (o.isMesh) { o.castShadow = !o.material.transparent; o.receiveShadow = true; if (/coal|ember|bulb|glow|flame/i.test(o.name + ' ' + o.material.name) && o.material.emissive) flick.add(o.material); } });
    lo.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
    const at = (name, def) => { const n = near.getObjectByName(name); return n ? n.getWorldPosition(new THREE.Vector3()) : lod.localToWorld(new THREE.Vector3(...def)); };
    const cart = { kind: c.kind, x: c.x, y, z: c.z, yaw: c.yaw, object: lod, vendor: at('vendor', NODES.vendor), customer: at('customer', NODES.customer), serve: at('serve', NODES.serve), smoke: [], glows: [] };
    cart.vendor.y = cart.customer.y = y;
    near.traverse(o => { if (/^smoke/i.test(o.name)) cart.smoke.push(o.getWorldPosition(new THREE.Vector3()));
      else if (/^glow/i.test(o.name)) cart.glows.push(o.getWorldPosition(new THREE.Vector3()));
      else if (o.isMesh && /coal|ember/i.test(o.name)) { const bb = new THREE.Box3().setFromObject(o), p = bb.getCenter(new THREE.Vector3()); p.y = bb.max.y; cart.glows.push(p); } });
    if (!cart.smoke.length) cart.smoke.push(lod.localToWorld(new THREE.Vector3(.3, 1.3, 0)));
    if (!cart.glows.length) cart.glows.push(lod.localToWorld(new THREE.Vector3(c.kind === 'hommos' ? -.3 : .0, c.kind === 'potato' ? .72 : 1.03, c.kind === 'potato' ? .3 : .05)));
    // one column of air over each smoke node (steam over the chickpeas, smoke over charcoal and oven), and a warm glow at the fire
    cart.air = []; const add = (p, k, w) => { if (slot >= SLOTS) return; air.E[slot].set(p.x, p.y, p.z, w); air.K[slot] = k; cart.air.push({ slot, w }); slot++; };
    for (const p of cart.smoke.slice(0, 3)) add(p, c.kind === 'hommos' ? 0 : 1, c.kind === 'hommos' ? 1 : .8);
    add(cart.glows[0], 3, c.kind === 'corn' ? .55 : c.kind === 'potato' ? .4 : .22);
    carts.push(cart);
  }
  const flickBase = [...flick].map(m => [m, m.emissiveIntensity]);
  return {
    group: root, carts,
    // a fresh copy of a thing for the hand: origin where the hand grips, y up
    item(name) { const g = files[name]?.clone() || new THREE.Group(); g.traverse(o => { if (o.isMesh) { o.castShadow = !o.material.transparent; o.receiveShadow = false; o.frustumCulled = false; } }); return g; },
    // the steam off the thing in the hand: pos = null switches it off; kind 2 small wisps, 0 cart-sized steam
    emit(pos, strength = 1, kind = 2) { if (!pos) { air.E[0].w = 0; return; } air.E[0].set(pos.x, pos.y, pos.z, strength); air.K[0] = kind; },
    update(dt, time, hero) {
      air.time.value = time;
      if (hero) for (const c of carts) { const on = Math.abs(c.x - hero.x) < 90 && Math.abs(c.z - hero.z) < 90; for (const a of c.air) air.E[a.slot].w = on ? a.w : 0; }
      for (let i = 0; i < flickBase.length; i++) flickBase[i][0].emissiveIntensity = flickBase[i][1] * (.86 + .14 * Math.sin(time * (9 + i * 3)) * Math.sin(time * 4.3 + i));
    }
  };
}
