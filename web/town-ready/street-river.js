// The water of the Nile: a moving surface (swell from river-shared.js, so boats ride on what is seen), drifting ripples under wandering gusts,
// a small planar reflection of its own cheap mirror scene, murky depth, foam at the wall, piers and hulls, wakes, and floating plants.
import * as THREE from 'three';
import { LIGHT, RIVER, LOTS, DECK, heightOf } from './plan.js';
import { WAVE_GLSL, FLOW, HULLS, MAX_HULLS, LEVEL } from './river-shared.js';
import { lcg } from './street-util.js';

const f = v => (Number.isInteger(v) ? v + '.' : String(v));
export const PIERS = [0, 1, 2, 3, 4, 5].map(k => -166 - 23 * k); // x of the bridge piers (street-items.js pier)

function rippleTexture() { // tileable normal map from a sum of waves with whole-number frequencies
  const n = 256, h = new Float32Array(n * n), r = lcg(99), waves = [];
  for (let k = 0; k < 40; k++) { const fx = Math.round((r() - .5) * 26), fz = Math.round((r() - .5) * 34); if (fx || fz) waves.push([fx, fz, r() * 6.28, 1 / Math.pow(Math.hypot(fx, fz), 1.3)]); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let v = 0; for (const [fx, fz, p, a] of waves) v += a * Math.sin(6.2831853 * (fx * i + fz * j) / n + p); h[j * n + i] = v; }
  const d = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const dx = (h[j * n + (i + 1) % n] - h[j * n + (i + n - 1) % n]) * 6, dz = (h[((j + 1) % n) * n + i] - h[((j + n - 1) % n) * n + i]) * 6, k = (j * n + i) * 4; d[k] = 128 + Math.max(-127, Math.min(127, dx * 127)); d[k + 1] = 128 + Math.max(-127, Math.min(127, dz * 127)); d[k + 2] = 255; d[k + 3] = 255; }
  return dataTex(d, n);
}
// four independent tileable value-noise fields, one per channel
function noiseRGBA() {
  const n = 256, d = new Uint8Array(n * n * 4), r = lcg(4242);
  for (let c = 0; c < 4; c++) {
    const v = new Float32Array(n * n);
    for (const [cells, amp] of [[8, .5], [16, .27], [32, .15], [64, .08]]) { const g = Float32Array.from({ length: cells * cells }, () => r()), s = n / cells;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / s, y = j / s, a = x | 0, b = y | 0; let u = x - a, w = y - b; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w); const G = (p, q) => g[(q % cells) * cells + (p % cells)];
        v[j * n + i] += amp * ((G(a, b) * (1 - u) + G(a + 1, b) * u) * (1 - w) + (G(a, b + 1) * (1 - u) + G(a + 1, b + 1) * u) * w); } }
    for (let i = 0; i < n * n; i++) d[i * 4 + c] = Math.max(0, Math.min(255, v[i] * 255));
  }
  return dataTex(d, n);
}
function dataTex(d, n) { const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }

// a grid fine under the camera and coarse far off; the vertex shader puts it round the camera and keeps it inside the river
function grid(N) {
  const pos = new Float32Array((N + 1) * (N + 1) * 3), idx = [], R = 620, a = .06, at = i => { const u = i / N * 2 - 1; return R * (a * u + (1 - a) * u * u * u); };
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const k = (j * (N + 1) + i) * 3; pos[k] = at(i); pos[k + 2] = at(j); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const p = j * (N + 1) + i; idx.push(p, p + N + 1, p + 1, p + 1, p + N + 1, p + N + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
  g.boundingBox = new THREE.Box3(new THREE.Vector3(RIVER.x0, LEVEL - .3, RIVER.z0 - 90), new THREE.Vector3(RIVER.x1, LEVEL + .3, RIVER.z1 + 90)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  return g;
}

const VERT = `varying vec3 vW; uniform float uTime;
${WAVE_GLSL}
void main(){
  vec2 c = floor(vec2(min(cameraPosition.x, ${f(RIVER.x1 - 4)}), cameraPosition.z)*2.+.5)*.5;
  vec3 w = vec3(clamp(position.x + c.x, ${f(RIVER.x0 - 4)}, ${f(RIVER.x1)}), ${f(LEVEL)}, clamp(position.z + c.y, ${f(RIVER.z0 - 90)}, ${f(RIVER.z1 + 90)}));
  float amp = 1. - smoothstep(70., 150., distance(w.xz, cameraPosition.xz));
  if (amp > 0.) w.y += riverWave(w.xz, uTime).x * amp;
  vW = w; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
}`;

const FRAG = `varying vec3 vW; uniform float uTime, uMirror; uniform vec3 uSun, uHz; uniform sampler2D tR, tN, tM; uniform mat4 uTM;
uniform int uHullN; uniform vec4 uHa[${MAX_HULLS}], uHb[${MAX_HULLS}];
${WAVE_GLSL}
const vec2 FLOW = vec2(${f(FLOW[0])}, ${f(FLOW[1])});
// ripple slope from the normal map laid at an angle and carried by drift
vec2 rip(vec2 p, float s, float ang, vec2 drift){ float c = cos(ang), q = sin(ang); mat2 m = mat2(c, q, -q, c); return (texture2D(tR, m*(p - drift*uTime)/s).xy*2.-1.)*m; }
void main(){
  vec2 q = vW.xz; float t = uTime; vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
  float nearK = 1. - smoothstep(60., 190., dist);
  vec2 flow = FLOW*t;
  vec2 qw = q + (texture2D(tN, (q - flow*.6)/83.).xy - .5)*5.; // bend the lattice so nothing repeats in rows
  // wind: gusts wander against the current; long slicks lie along the flow
  float g1 = texture2D(tN, (q - vec2(.7,-2.1)*t)/150.).r, g2 = texture2D(tN, (q - vec2(-.3,-3.2)*t)/47.).g;
  float ruff = smoothstep(.42, .60, g1*.62 + g2*.38);
  float slick = smoothstep(.55, .70, texture2D(tN, vec2(qw.x/21., (qw.y - flow.y)/190.)).b);
  ruff *= 1. - .85*slick;
  vec3 wv = riverWave(q, t);
  vec2 sl = wv.yz * (1. - smoothstep(70.,150.,dist));
  sl += rip(qw, 23., .35, FLOW*1.15) * .055;
  sl += rip(qw, 7.3, -.8, FLOW + vec2(.07,-.10)) * mix(.05, .11, ruff);
  sl += rip(q.yx, 3.7, .2, FLOW.yx*1.05) * .028 * nearK; // the slow boil of the current, there even in the calm patches
  sl += rip(qw, 2.3, 1.9, FLOW*.7 + vec2(-.22,-.34)) * mix(.012, .17, ruff) * (.35 + .65*nearK);
  float foam = 0., shade = 0.;
  float grain = smoothstep(.40, .66, texture2D(tN, (qw - flow*1.2)/3.1).a*.65 + texture2D(tN, (q + vec2(.21,-.33)*t)/1.3).r*.35);
  // the embankment: small waves thrown back, and a lapping line of foam that comes and goes
  float de = ${f(RIVER.x1)} - q.x, dwest = q.x - ${f(RIVER.x0)}, dw = min(de, dwest); // both quays
  if (dw < 6.) {
    float n = texture2D(tN, vec2(q.y/9., t*.045)).g;
    sl.x += sin(dw*6.5 + t*3.4 + n*9.) * exp(-dw*.85) * (de < dwest ? .09 : -.09);
    float lap = .10 + .55*smoothstep(.35,.7,n) + .08*sin(t*1.9 + q.y*1.7);
    foam += (1. - smoothstep(0., lap, dw)) * (.35 + .65*grain);
  }
  // piers: foam round them, a heap of water upstream, swirling eddies downstream
  if (q.x < -158. && q.x > -290. && ((q.y > 30. && q.y < 90.) || (q.y > -184. && q.y < -130.))) { // the old bridge, and the flyover's shorter, stouter piers
    float k = clamp(floor((-166. - q.x)/23. + .5), 0., 5.), px = -166. - 23.*k;
    bool fly = q.y < -60.; float across = q.x - px, az = q.y - (fly ? ${f(DECK.z)} : 43.), hl = fly ? 3.2 : 6.2;
    float d = length(vec2(across, max(abs(az) - hl, 0.))) - (fly ? 1.6 : 1.2);
    foam += (1. - smoothstep(0., .55 + .5*step(az, .2 - hl), d)) * (.45 + .55*grain);
    shade = max(shade, (1. - smoothstep(0., 2.2, d))*.5);
    float al = az - hl - .4;
    if (al > 0.) {
      float wid = 1.1 + al*.11, sway = sin(al*.95 - t*1.5 + px)*min(al*.11, 1.1), e = exp(-al/13.) * (1. - smoothstep(wid*.4, wid, abs(across - sway)));
      sl += vec2(cos(al*2.2 - t*3.3 + across*2.4), sin(across*3.7 + t*2.1 - al)) * e * .2;
      foam += e * smoothstep(.55,.8, texture2D(tN, vec2((across - sway)/2.2, (al - t*.5)/6.)).b) * .8;
    }
  }
  // hulls: contact foam and shadow all round, and a V of wash behind anything under way
  for (int i = 0; i < ${MAX_HULLS}; i++) {
    if (i >= uHullN) break;
    vec4 A = uHa[i], B = uHb[i]; vec2 o = q - A.xy; if (dot(o,o) > 3600.) continue;
    float u = o.x*A.w - o.y*A.z, v = o.x*A.z + o.y*A.w, sp = B.z;
    vec2 e = vec2(u/B.y, v/B.x); e *= e; float d = (sqrt(sqrt(dot(e,e))) - 1.) * min(B.x, B.y); // squarish, like a hull
    if (d < 3.) {
      foam += (1. - smoothstep(0., .28 + .25*min(abs(sp),1.5), abs(d - .05))) * (.25 + .5*min(abs(sp),1.) + .35*grain) * .75;
      shade = max(shade, 1. - smoothstep(-.2, 1.6, d));
      sl += normalize(o + 1e-4) * sin(d*5.5 - t*4.2) * exp(-max(d,0.)*1.1) * .07;
    }
    if (abs(sp) > .08) {
      float way = sign(sp), back = -v*way - B.x*.75;
      if (back > 0. && back < 55.) {
        float arm = B.y*.8 + back*.34, fade = exp(-back/24.) * min(abs(sp)*1.3, 1.), w = .35 + back*.055;
        float a1 = (abs(u) - arm)/w, ridge = exp(-a1*a1);
        sl += vec2(A.w, -A.z) * sign(u) * sin((abs(u) - arm)*3.2 + t*2.) * ridge * fade * .28;
        float churn = (1. - smoothstep(B.y*.35, B.y*.75 + back*.05, abs(u))) * exp(-back/11.);
        foam += (ridge*.5*grain + churn*.9*grain) * fade;
        ruff *= 1. - .5*churn;
      }
    }
  }
  vec3 n = normalize(vec3(sl.x, 1., sl.y));
  float ndv = max(dot(n, V), 0.);
  float fres = clamp(.035 + .965*pow(1. - ndv, 4.), 0., .94);
  vec3 R = reflect(-V, n); R.y = abs(R.y) + .008; R = normalize(R);
  float y = R.y, s = max(dot(R, uSun), 0.);
  vec3 sky = mix(uHz*1.05, vec3(.60,.30,.22), smoothstep(.0,.2,y)); sky = mix(sky, vec3(.20,.22,.38), smoothstep(.12,.55,y)); sky = mix(sky, vec3(.07,.10,.24), smoothstep(.45,1.,y));
  sky += vec3(1.,.52,.18)*(pow(s,5.)*.22 + pow(s,40.)*.45);
  vec3 refl = sky;
  if (uMirror > 0.) { // the mirrored scene, pulled about by the ripples and smeared up and down
    vec4 pm = uTM * vec4(q.x, ${f(LEVEL)}, q.y, 1.);
    vec2 uv = pm.xy/pm.w, k = vec2(.035, .11) * clamp(14./dist, .22, 1.);
    uv += vec2(sl.x, sl.y) * k;
    float sp = (.0035 + .014*ruff) * clamp(20./dist, .35, 1.);
    vec4 m = (texture2D(tM, uv + vec2(0., sp)) + texture2D(tM, uv - vec2(0., sp))) * .5;
    refl = mix(sky, m.rgb / max(m.a, .001), m.a * uMirror);
  }
  refl *= mix(1.04, .80, ruff);
  // the body of the river: green-brown silt, a little paler and showing the stones near the wall
  vec3 body = vec3(.047,.043,.017) * (.85 + .3*g1) * (.8 + .35*max(dot(n, uSun), 0.) + .25*max(wv.x*8., 0.));
  // silt in long clouds going by, and the near faces of the ripples catching what light there is: seen from above, the water still moves
  float silt = texture2D(tN, vec2(qw.x/6.5, (qw.y - flow.y)/34.)).g;
  body *= (.68 + .66*smoothstep(.3,.7,silt)) * clamp(1. + dot(sl, uSun.xz)*4.5, .5, 1.9);
  float shallow = 1. - smoothstep(0., 4.2, dw);
  if (shallow > 0.) {
    vec2 b = q + n.xz*2.4 - V.xz/max(V.y,.25)*.7;
    float st = texture2D(tN, b/4.3).a, st2 = texture2D(tN, b/1.1).g;
    vec3 bed = vec3(.17,.125,.052) * (.25 + 1.6*smoothstep(.35,.7,st)) * (.6 + .8*st2);
    float web = pow(1. - abs(texture2D(tN, (b + vec2(t*.11, t*.07))/3.4).r - texture2D(tN, (b - vec2(t*.06, t*.13))/2.9).g)*2.2, 6.);
    body = mix(body, bed + vec3(.35,.25,.09)*max(web,0.), shallow*shallow*.75);
    fres *= 1. - .35*shallow*ndv;
  }
  vec3 col = mix(body, refl, fres) * (1. - .5*shade);
  // leaning wave backs let the low sun through, a warm olive
  col += vec3(.05,.036,.006) * clamp(sl.y*7. + wv.x*9., 0., 1.) * pow(max(dot(-V, uSun)*.5+.5, 0.), 3.) * (1. - fres);
  if (s > .93) { float tw = texture2D(tN, q*.9/2.7 + vec2(.19,-.41)*t).r * texture2D(tN, q/3.9 - vec2(.23,.17)*t).g; // the path of the sun, flickering
    col += vec3(1.,.66,.3) * (pow(s, 520.)*34. + pow(s, 110.)*.9) * (.25 + 3.2*smoothstep(.27,.46,tw)) * (1. - shade); }
  // drifting lines of foam and scum, drawn out by the current
  if (nearK > 0.) foam += smoothstep(.66,.76, texture2D(tN, vec2(qw.x/3.4, (qw.y - flow.y)/31.)).a) * smoothstep(.52,.66, g1) * grain * .65 * nearK;
  vec3 foamC = vec3(.50,.40,.27) * (.75 + .5*max(uSun.y + dot(n.xz, uSun.xz), 0.)) * (1. - .45*shade);
  col = mix(col, foamC, clamp(foam, 0., .88));
  col = mix(col, uHz, smoothstep(55., 320., dist)*.93);
  gl_FragColor = vec4(col, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// ---------- the mirror: a scene of its own holding cheap stand-ins, seen from under the water
function mirrorMaterial(tint, o = {}) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexColors: !!o.colors, uniforms: { uTint: { value: tint }, uSun: { value: new THREE.Vector3(...LIGHT.sun).normalize() }, uHz: { value: new THREE.Color(LIGHT.fog) } },
    vertexShader: `${o.pm ? 'attribute vec4 pm;' : ''} varying vec3 vC, vN, vW; varying float vG;
      void main(){ mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = m*instanceMatrix;
        #endif
        vC = vec3(1.);
        #ifdef USE_COLOR
          vC = color.rgb${o.sqrt ? '*color.rgb' : ''};
        #endif
        vG = ${o.pm ? 'pm.z' : '0.'}; vN = normalize(mat3(m)*normal); vec4 w = m*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 uTint, uSun, uHz; varying vec3 vC, vN, vW; varying float vG;
      void main(){ vec3 base = vC*uTint; vec3 c = base*(vec3(.23,.25,.34) + vec3(1.,.62,.34)*max(dot(normalize(vN), uSun), 0.)*1.35);
        if (vG > .5) c = base*3.2;
        c = mix(c, uHz, smoothstep(45., 260., distance(vW, cameraPosition))*.88); gl_FragColor = vec4(c, 1.); }` });
}

function mirrorRig(U, uniforms) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(), rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: true });
  rt.texture.name = 'river-mirror'; uniforms.tM.value = rt.texture;
  const cache = new Map(), follow = [], size = new THREE.Vector2(), clearC = new THREE.Color(), pos = new THREE.Vector3(), look = new THREE.Vector3(), rot = new THREE.Matrix4(), up = new THREE.Vector3(), plane = new THREE.Plane(), cp = new THREE.Vector4(), qv = new THREE.Vector4(), fr = new THREE.Frustum(), pv = new THREE.Matrix4();
  const box = new THREE.Box3(new THREE.Vector3(RIVER.x0, LEVEL - .2, -260), new THREE.Vector3(RIVER.x1, LEVEL + .2, 260)), N = new THREE.Vector3(0, 1, 0);
  let frame = 0, ready = false, busy = false;
  const stats = { renders: 0, calls: 0, triangles: 0, ms: 0 };
  const mat = o => {
    const g = o.geometry, src = Array.isArray(o.material) ? o.material[0] : o.material, street = !!g.attributes.pm, colors = !!g.attributes.color;
    const key = street ? 'st' : src.uuid; let m = cache.get(key);
    if (!m) cache.set(key, m = mirrorMaterial(street ? new THREE.Color(1, 1, 1) : (src.color ? src.color.clone() : new THREE.Color(.5, .4, .3)), { colors, pm: street, sqrt: street }));
    return m;
  };
  // add a stand-in for a mesh; moving ones (boats) copy its place before every mirror render
  const add = (o, moving = false, own = false) => {
    let p;
    if (o.isInstancedMesh) { p = new THREE.InstancedMesh(o.geometry, own ? o.material : mat(o), o.count); p.instanceMatrix = o.instanceMatrix; }
    else p = new THREE.Mesh(o.geometry, own ? o.material : mat(o));
    o.updateWorldMatrix(true, false); p.matrixAutoUpdate = false; p.matrix.copy(o.matrixWorld); p.matrixWorldNeedsUpdate = true; p.frustumCulled = o.frustumCulled; scene.add(p);
    if (moving) follow.push([p, o]); return p;
  };
  // buildings along the river are only ever seen broken up in the water: dark blocks with a few lit windows are enough
  // (the west district's blocks are a group of their own: they show in the water only once the painted far shore has made way for the district)
  const west = new THREE.Group(); west.visible = false; scene.add(west);
  const blocks = (lamps) => {
    const r = lcg(77), lit = [[[], []], [[], []]];
    for (const w of [0, 1]) { const lots = LOTS.filter(l => !l.pass && l.x0 < -55 && (l.area === 'west') === !!w), [pts, col] = lit[w];
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mirrorMaterial(new THREE.Color(.24, .17, .12)), lots.length), m = new THREE.Matrix4();
      lots.forEach((l, i) => { const h = heightOf(l); m.makeScale(l.x1 - l.x0, h, l.z1 - l.z0).setPosition((l.x0 + l.x1) / 2, h / 2, (l.z0 + l.z1) / 2); im.setMatrixAt(i, m);
        for (let y = 5.5; y < h - 1; y += 3.3) for (let z = l.z0 + 1.5; z < l.z1 - 1; z += 3.2) if (r() < .2) { pts.push(w ? l.x1 + .1 : l.x0 - .1, y, z); col.push(1.5, .9, .4); } });
      im.computeBoundingSphere(); (w ? west : scene).add(im); }
    for (const l of lamps) if (l.x < -100) { const [pts, col] = lit[l.x < -299 ? 1 : 0]; pts.push(l.x, l.y, l.z); col.push(5, 3, 1.1); }
    lit.forEach(([pts, col], w) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      (w ? west : scene).add(new THREE.Points(g, new THREE.PointsMaterial({ size: 2.6, sizeAttenuation: false, vertexColors: true }))); });
  };
  const render = (renderer, camera) => {
    if (busy || !camera.isPerspectiveCamera) return;
    const c = camera.matrixWorld.elements, x = c[12], y = c[13];
    const near = (x < -96 && x > -345) || (y > 14 && x < -40 && x > -400);
    frame++;
    if (!near && ready) { uniforms.uMirror.value = 0; return; }
    if (ready && uniforms.uMirror.value > 0 && (frame & 1)) return; // every second frame; the projection keeps the old picture in place
    fr.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); if (ready && !fr.intersectsBox(box)) return;
    const t0 = performance.now(); busy = true;
    renderer.getDrawingBufferSize(size); const w = Math.max(64, Math.round(size.x * .3)), h = Math.max(64, Math.round(size.y * .3)); if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    // the camera mirrored in the water plane (as three's Reflector does it), with its near plane on the surface
    pos.setFromMatrixPosition(camera.matrixWorld); rot.extractRotation(camera.matrixWorld); look.set(0, 0, -1).applyMatrix4(rot).add(pos); up.set(0, 1, 0).applyMatrix4(rot);
    cam.position.set(pos.x, 2 * LEVEL - pos.y, pos.z); look.y = 2 * LEVEL - look.y; cam.up.set(up.x, -up.y, up.z); cam.lookAt(look); cam.near = camera.near; cam.far = camera.far; cam.updateMatrixWorld(); cam.projectionMatrix.copy(camera.projectionMatrix);
    uniforms.uTM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    plane.setFromNormalAndCoplanarPoint(N, look.set(0, LEVEL + .02, 0)).applyMatrix4(cam.matrixWorldInverse); cp.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const p = cam.projectionMatrix.elements; qv.set((Math.sign(cp.x) + p[8]) / p[0], (Math.sign(cp.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); cp.multiplyScalar(2 / cp.dot(qv)); p[2] = cp.x; p[6] = cp.y; p[10] = cp.z + 1; p[14] = cp.w;
    for (let i = 0; i < follow.length; i++) { const [a, b] = follow[i]; a.matrix.copy(b.matrixWorld); a.matrixWorldNeedsUpdate = true; }
    const prev = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, ir = renderer.info.autoReset, alpha = renderer.getClearAlpha(); renderer.getClearColor(clearC);
    const { calls, triangles } = renderer.info.render; renderer.info.autoReset = false; renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam);
    stats.calls = renderer.info.render.calls - calls; stats.triangles = renderer.info.render.triangles - triangles; renderer.info.render.calls = calls; renderer.info.render.triangles = triangles;
    renderer.setRenderTarget(prev); renderer.setClearColor(clearC, alpha); renderer.shadowMap.autoUpdate = auto; renderer.info.autoReset = ir;
    uniforms.uMirror.value = 1; ready = true; busy = false; stats.renders++; stats.ms = performance.now() - t0;
  };
  return { scene, add, blocks, west, render, stats };
}

export function makeWater(U) {
  const uniforms = { uTime: U.uTime, uSun: U.uSun, uHz: { value: new THREE.Color(LIGHT.fog) }, tR: { value: rippleTexture() }, tN: { value: noiseRGBA() }, tM: { value: null }, uTM: { value: new THREE.Matrix4() }, uMirror: { value: 0 }, uHullN: HULLS.count, uHa: HULLS.a, uHb: HULLS.b };
  const mesh = new THREE.Mesh(grid(112), new THREE.ShaderMaterial({ fog: false, uniforms, vertexShader: VERT, fragmentShader: FRAG })); mesh.name = 'street-water'; mesh.matrixAutoUpdate = false;
  const mirror = mirrorRig(U, uniforms); mesh.onBeforeRender = (renderer, scene, camera) => mirror.render(renderer, camera);
  return { mesh, mirror, uniforms };
}

// ---------- what floats: clumps of water hyacinth and fallen leaves, carried by the current and riding the swell
function hyacinth() {
  const pos = [], col = [], r = lcg(8), c = new THREE.Color();
  const tri = (a, b, d, hex, k = 1) => { c.set(hex).multiplyScalar(k); for (const p of [a, b, d]) { pos.push(...p); col.push(c.r, c.g, c.b); } };
  for (let n = 0; n < 7; n++) {
    const px = n ? Math.cos(n * 2.4) * Math.sqrt(n / 7) * .6 : 0, pz = n ? Math.sin(n * 2.4) * Math.sqrt(n / 7) * .6 : 0, s = .75 + r() * .5;
    for (let l = 0; l < 7; l++) { // a round, spoon-shaped leaf on a swollen stalk
      const a = l / 7 * 6.28 + r() * .8, ca = Math.cos(a), sa = Math.sin(a), out = (.09 + r() * .09) * s, h = (.04 + r() * .11) * s, R = (.075 + r() * .045) * s, hex = [0x4f7a22, 0x5d8a28, 0x42661c, 0x6d9430][(r() * 4) | 0];
      const base = [px, .0, pz], mid = [px + ca * out, h, pz + sa * out], ring = [];
      for (let k = 0; k < 6; k++) { const b = k / 6 * 6.28, u = Math.cos(b) * R, v = Math.sin(b) * R * .85; ring.push([mid[0] + ca * u - sa * v, h + Math.cos(b) * R * .5 + Math.abs(Math.sin(b)) * R * .25, mid[2] + sa * u + ca * v]); }
      tri(base, [mid[0] - sa * .012, h, mid[2] + ca * .012], [mid[0] + sa * .012, h, mid[2] - ca * .012], 0x5a7c2a);
      for (let k = 0; k < 6; k++) tri([mid[0], h + .008, mid[2]], ring[k], ring[(k + 1) % 6], hex, k % 2 ? 1 : .86);
    }
    if (n % 5 === 1) { // a spike of pale violet flowers
      const top = .26 * s; tri([px - .008, 0, pz], [px + .008, 0, pz], [px, top, pz], 0x5a7c2a);
      for (let k = 0; k < 6; k++) { const y = top - .1 + k * .024, a = k * 2.3, fx = px + Math.cos(a) * .03, fz = pz + Math.sin(a) * .03;
        for (let p = 0; p < 5; p++) { const b = p / 5 * 6.28, b2 = b + .9; tri([fx, y, fz], [fx + Math.cos(b) * .04, y + .012, fz + Math.sin(b) * .04], [fx + Math.cos(b2) * .03, y + .022, fz + Math.sin(b2) * .03], p === 0 ? 0xe0c040 : 0xa890d8); } }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
function leaf() {
  const g = new THREE.BufferGeometry(), p = [[-.09, 0, 0], [0, .012, .045], [.1, .004, 0], [0, .012, -.045]], pos = [], col = [];
  for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...p[i]); col.push(1, 1, 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
export function makeFloating(U) {
  const group = new THREE.Group(); group.name = 'street-floating';
  const material = () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: THREE.DoubleSide, envMapIntensity: .3 });
    m.onBeforeCompile = sh => { sh.uniforms.uTime = U.uTime;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime;\n${WAVE_GLSL}`).replace('#include <project_vertex>', `
        vec4 wp = instanceMatrix * vec4(transformed, 1.); vec2 home = instanceMatrix[3].xz;
        float z = mod(home.y + ${f(FLOW[1])}*uTime + 220., 440.) - 220.; vec2 at = vec2(home.x + sin(uTime*.07 + home.y)*.7, z);
        float spin = uTime*.05*(fract(home.y*.37) - .5), cs = cos(spin), sn = sin(spin); vec2 o = mat2(cs, sn, -sn, cs)*(wp.xz - home);
        vec3 wv = riverWave(at, uTime); wp = vec4(at.x + o.x, wp.y + wv.x - dot(o, wv.yz) + .012, at.y + o.y, 1.);
        vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`).replace('#include <worldpos_vertex>', 'vec4 worldPosition = wp;'); };
    m.customProgramCacheKey = () => 'st-float'; return m; };
  const r = lcg(31), mm = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  // lanes that miss the moored boats (x > -156) and the piers
  const laneX = near => { for (;;) { const x = near ? -156.5 - r() * r() * 24 : -158 - r() * 70; if (PIERS.every(p => Math.abs(x - p) > 2.6)) return x; } };
  const spread = (geo, n, size, at, tint) => {
    const im = new THREE.InstancedMesh(geo, material(), n);
    for (let i = 0; i < n; i++) { const [x, z] = at(i), s = size(); q.setFromAxisAngle(up, r() * 6.28); mm.compose(new THREE.Vector3(x, LEVEL, z), q, new THREE.Vector3(s, s, s)); im.setMatrixAt(i, mm); im.setColorAt(i, tint()); }
    im.boundingSphere = new THREE.Sphere(new THREE.Vector3(-185, LEVEL, 0), 232); im.receiveShadow = false; group.add(im); return im;
  };
  let cx = 0, cz = 0;
  spread(hyacinth(), 48, () => .6 + r() * .75, i => { if (i % 4 === 0) { cx = laneX(i % 12 !== 0); cz = -200 + r() * 400; } const x = cx + (r() - .5) * 3; return [PIERS.every(p => Math.abs(x - p) > 2.2) ? x : cx, cz + (r() - .5) * 5]; }, () => c.setRGB(.85 + r() * .3, .9 + r() * .2, .8 + r() * .3));
  spread(leaf(), 420, () => .7 + r() * .9, () => [laneX(r() < .75), -210 + r() * 420], () => c.setHex([0x8a6a22, 0x6a5a1e, 0x9a5a20, 0x55641e, 0xa89040][(r() * 5) | 0]));
  return group;
}
