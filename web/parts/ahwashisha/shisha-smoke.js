// The smoke of the ahwa shisha: lit puffs (breaths out and the haze over the tables), thin threads off the coals, bubbles.
// One draw call each; nothing is drawn when nothing is alive.
import * as THREE from 'three';
import { noise } from './shisha-tex.js';

// four soft, torn puffs in a 2x2 sheet
function puffTex() {
  const S = 256, H = S / 2, d = new Uint8Array(S * S * 4);
  for (let k = 0; k < 4; k++) for (let j = 0; j < H; j++) for (let i = 0; i < H; i++) {
    const u = (i + .5) / H, v = (j + .5) / H, x = u * 2 - 1, y = v * 2 - 1, o = k * 11;
    // torn, wispy: the coordinates are dragged about twice before the noise is read
    const du = (noise(u, v, 4, 4, o + 1) - .5) * .5 + (noise(u, v, 9, 9, o + 2) - .5) * .22, dv = (noise(u, v, 4, 4, o + 3) - .5) * .5 + (noise(u, v, 9, 9, o + 4) - .5) * .22;
    const wx = x + du, wy = y + dv, uu = u + du * .35, vv = v + dv * .35;
    const n = noise(uu, vv, 6, 6, o + 5) * .46 + noise(uu, vv, 13, 13, o + 6) * .32 + noise(uu, vv, 29, 29, o + 7) * .22;
    let a = Math.max(0, 1 - Math.hypot(wx, wy) / .95); a = a * a * (3 - 2 * a) * Math.min(1, Math.max(0, (n - .34) * 3.1));
    a *= Math.min(1, Math.max(0, (1 - Math.hypot(x, y)) * 4));
    const p = ((j + (k >> 1) * H) * S + i + (k & 1) * H) * 4; d[p] = d[p + 1] = d[p + 2] = n * 255; d[p + 3] = Math.min(255, a * 300);
  }
  const t = new THREE.DataTexture(d, S, S); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

const attr = (g, name, n, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
function quad(n) { const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = 0; return g; }
const BLEND = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

export function makeSmoke(light, sunDir) {
  const uni = {
    map: { value: puffTex() }, sunV: { value: new THREE.Vector3(0, 1, 0) }, sunC: { value: new THREE.Color() }, skyC: { value: new THREE.Color() }, gndC: { value: new THREE.Color() },
    upV: { value: new THREE.Vector3(0, 1, 0) }, time: { value: 0 }, thin: { value: 1 }, day: { value: 1 },
  };
  const sunW = new THREE.Vector3(...sunDir).normalize();
  const bulbSky = new THREE.Color(.32, .28, .23), bulbGnd = new THREE.Color(.38, .30, .21);
  function setLight(night) {
    const k = 1 - night;
    uni.sunC.value.set(light.sunColor).multiplyScalar(light.sunI * .095 * k);
    uni.skyC.value.set(light.hemiSky).multiplyScalar(light.hemiI * .85).addScalar(.2).lerp(bulbSky, night);
    // at night the ahwa's bulbs light it warm from all round: it stays a soft light grey, only thinner
    uni.gndC.value.set(light.hemiGround).multiplyScalar(light.hemiI * .6).lerp(bulbGnd, night);
    uni.thin.value = 1.65 - 1.21 * night; uni.day.value = k;
  }
  setLight(0);

  // ---- puffs ----
  const MAX = 420, HAZE = 24, P = [], free = [];
  const g = quad(MAX + HAZE), aP = attr(g, 'aP', MAX + HAZE, 4), aQ = attr(g, 'aQ', MAX + HAZE, 4);   // centre+size, alpha+turn+sheet+floor
  const mat = new THREE.ShaderMaterial({
    uniforms: uni, ...BLEND,
    vertexShader: `attribute vec4 aP, aQ; varying vec2 vUv, vP; varying vec3 vView; varying float vA, vY;
      void main(){ vec4 mv = modelViewMatrix * vec4(aP.xyz, 1.); float s = aP.w, c = cos(aQ.y), sn = sin(aQ.y);
        vec2 q = position.xy; vec2 r = vec2(q.x * c - q.y * sn, q.x * sn + q.y * c) * s; mv.xy += r;
        vP = r / s * 2.; vUv = (position.xy + .5) * .5 + vec2(mod(aQ.z, 2.), floor(aQ.z * .5)) * .5;
        vY = (inverse(viewMatrix) * mv).y - aQ.w;   // height above the floor: no hard edge where a puff meets it
        vA = aQ.x * smoothstep(.15, .9, -mv.z);      // never a wall of smoke right in the lens
        vView = mv.xyz;
        vec4 p = projectionMatrix * mv;
        // pull the depth towards the eye so that things right behind a puff do not slice it
        vec4 n = projectionMatrix * vec4(mv.xyz * (1. - min(.35 * s, .2) / max(length(mv.xyz), .3)), 1.); p.z = n.z / n.w * p.w;
        gl_Position = p; }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 sunV, sunC, skyC, gndC, upV; uniform float thin, day; varying vec2 vUv, vP; varying vec3 vView; varying float vA, vY;
      void main(){ vec4 t = texture2D(map, vUv); float a = min(.93, t.a * vA * thin) * smoothstep(-.02, .14, vY); if (a < .012) discard;
        vec3 n = normalize(vec3(vP * .8 + (t.r - .5) * 1.2, sqrt(max(.05, 1. - dot(vP, vP) * .7))));
        vec3 col = mix(gndC, skyC, clamp(dot(n, upV) * .5 + .5, 0., 1.));
        float through = pow(max(0., dot(normalize(vView), sunV)), 3.);   // lit from behind it glows
        col += sunC * (clamp(dot(n, sunV) * .6 + .4, 0., 1.) + through * 1.6);
        col *= .8 + t.r * .4;
        // the underside is in its own shade, a little blue: it is what shows a breath against a bright wall
        col *= mix(vec3(1.), vec3(.46, .50, .60), day * smoothstep(.55, -.6, dot(vP, upV.xy) + (t.r - .5) * .6));
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a); }`,
  });
  const puffs = new THREE.Mesh(g, mat); puffs.frustumCulled = false; puffs.renderOrder = 6;

  const rnd = (a = 1) => (Math.random() - .5) * a;
  function spawn(p) { if (P.length >= MAX) return false; P.push(p); return true; }
  const queue = [];   // breaths still coming out of a mouth
  function exhale(m, amount = 1, floor = 0) {
    const d = new THREE.Vector3(m.dx || 0, m.dy || 0, m.dz ?? 1).normalize(), side = new THREE.Vector3(0, 1, 0).cross(d).normalize(), up = d.clone().cross(side);
    queue.push({ x: m.x, y: m.y, z: m.z, d, side, up, n: Math.round(24 + 66 * amount), done: 0, t: 0, dur: .8 + amount * .9, amount, floor });
  }
  const hazes = [];
  function addHaze(x0, x1, z0, z1, y) {
    for (let i = hazes.length, n = Math.min(HAZE, i + 3); i < n; i++) hazes.push({ x0, x1, z0, z1, y: y + 1.75 + rnd(.55), floor: y, u: Math.random(), w: Math.random(), s: .75 + Math.random() * .65, a: .03 + Math.random() * .03, sh: i & 3, ph: Math.random() * 9 });
  }

  const sorted = [];
  const cam = new THREE.Vector3(), fwd = new THREE.Vector3();
  function updatePuffs(dt, t, camera, night, hazeOn) {
    for (let i = queue.length; i--;) {
      const q = queue[i]; q.t += dt;
      const want = Math.min(q.n, Math.ceil(q.n * q.t / q.dur));
      while (q.done < want) {
        const f = q.done++ / q.n, age = Math.random() * dt, sp = (.95 - .62 * f) * (.65 + .35 * q.amount) * (.8 + Math.random() * .4);
        const a = Math.random() * 6.3, ro = Math.sqrt(Math.random()), body = Math.random() < .2;   // a few wide faint ones carry the mass, the rest draw the curls
        const ox = q.side.x * Math.cos(a) + q.up.x * Math.sin(a), oy = q.side.y * Math.cos(a) + q.up.y * Math.sin(a), oz = q.side.z * Math.cos(a) + q.up.z * Math.sin(a), sw = .02 + .15 * ro * (.4 + f);
        const vx = q.d.x * sp + ox * sw, vy = q.d.y * sp + oy * sw, vz = q.d.z * sp + oz * sw;
        spawn({ x: q.x + vx * age + q.d.x * .012 + ox * .008 * ro, y: q.y + vy * age + q.d.y * .012 + oy * .008 * ro, z: q.z + vz * age + q.d.z * .012 + oz * .008 * ro, vx, vy, vz, age,
          life: (body ? 4.2 : 2.6) + Math.random() * 2.6 + f, s0: .016, s1: body ? .22 + Math.random() * .14 : .07 + Math.random() * .12, a: (body ? .42 : .88 - .32 * f) * (.55 + .45 * q.amount),
          rot: Math.random() * 6.3, spin: (Math.random() < .5 ? -1 : 1) * (.5 + Math.random() * 1.6), sh: Math.random() * 4 | 0, ph: Math.random() * .6, floor: q.floor });
      }
      if (q.done >= q.n) queue.splice(i, 1);
    }
    let n = 0;
    camera.getWorldPosition(cam); camera.getWorldDirection(fwd);
    sorted.length = 0;
    for (let i = P.length; i--;) {
      const p = P[i]; p.age += dt;
      if (p.age >= p.life) { P[i] = P[P.length - 1]; P.pop(); continue; }
      const drag = Math.exp(-2.1 * dt), c = Math.min(1, p.age * 1.4);
      p.vx *= drag; p.vy *= drag; p.vz *= drag;
      // rolls and curls (neighbours move together, so the cloud folds over itself instead of just spreading), then the draught of the street
      const X = p.x * 11, Y = p.y * 11, Z = p.z * 11, s = t * .9 + p.ph;
      const cx = Math.sin(Y + s) * Math.cos(Z * .8 - s) + .5 * Math.sin(Z * 2.1 + s * 1.7), cy = Math.sin(Z - s * .8) * Math.cos(X * .9 + s) + .5 * Math.sin(X * 2.3 - s), cz = Math.sin(X + s * .6) * Math.cos(Y * .7 - s) + .5 * Math.sin(Y * 1.9 + s * 1.3);
      p.x += (p.vx + (cx * .075 + .045) * c) * dt; p.y += (p.vy + (cy * .055 + .04) * c) * dt; p.z += (p.vz + (cz * .075 + .015) * c) * dt; p.rot += p.spin * dt / (1 + p.age * 1.5);
      const u = p.age / p.life, size = p.s0 + p.s1 * (1 - Math.exp(-p.age * .75)) + p.age * .025;
      const a = p.a * Math.min(1, p.age / .12) * Math.pow(1 - u, 1.4) * Math.min(1, .12 / size + .45);
      sorted.push([(p.x - cam.x) * fwd.x + (p.y - cam.y) * fwd.y + (p.z - cam.z) * fwd.z, p.x, p.y, p.z, size, a, p.rot, p.sh, p.floor]);
    }
    if (hazeOn) for (const h of hazes) {
      const k = .5 + .5 * Math.sin(t * .11 + h.ph), x = h.x0 + (h.x1 - h.x0) * ((h.u + t * .006 + Math.sin(t * .07 + h.ph) * .04) % 1), z = h.z0 + (h.z1 - h.z0) * h.w + Math.sin(t * .09 + h.ph * 2) * .25, y = h.y + Math.sin(t * .13 + h.ph) * .08;
      const uu = (h.u + t * .006 + Math.sin(t * .07 + h.ph) * .04) % 1, edge = Math.min(1, Math.min(uu, 1 - uu) * 7);   // no popping where it wraps round
      sorted.push([(x - cam.x) * fwd.x + (y - cam.y) * fwd.y + (z - cam.z) * fwd.z, x, y, z, h.s * (.85 + .3 * k), h.a * edge * (.6 + .5 * k), h.ph + t * .02 * (h.sh - 1.5), h.sh, h.floor]);
    }
    sorted.sort((a, b) => b[0] - a[0]);
    for (const s of sorted) { if (s[0] < -.5) continue; aP.array.set([s[1], s[2], s[3], s[4]], n * 4); aQ.array.set([s[5], s[6], s[7], s[8]], n * 4); n++; }
    g.instanceCount = n; puffs.visible = n > 0;
    if (n) for (const a of [aP, aQ]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }

  // ---- threads off the coals ----
  const TM = 48, tg = new THREE.InstancedBufferGeometry();
  { const q = new THREE.PlaneGeometry(1, 1, 1, 20); tg.index = q.index; tg.setAttribute('position', q.attributes.position); }
  const aT = attr(tg, 'aT', TM, 4), aU = attr(tg, 'aU', TM, 2); tg.instanceCount = 0;   // foot+height, strength+seed
  const threads = new THREE.Mesh(tg, new THREE.ShaderMaterial({
    uniforms: uni, ...BLEND,
    vertexShader: `attribute vec4 aT; attribute vec2 aU; uniform float time; varying vec2 vUv; varying float vA, vSeed;
      void main(){ float h = position.y + .5, H = aT.w, s = aU.y;
        vec3 p = aT.xyz + vec3(0., h * H, 0.);
        p.x += (sin(h * 7. - time * 1.7 + s) * .045 + sin(h * 17. - time * 3.1 + s * 2.) * .014) * h * H * 2. + h * h * H * .12;
        p.z += (cos(h * 6. - time * 1.3 + s * 3.) * .04 + sin(h * 13. - time * 2.4) * .012) * h * H * 2.;
        vec3 side = normalize(cross(vec3(0, 1, 0), p - cameraPosition)); float w = .006 + h * h * H * .2;
        p += side * position.x * w;
        vUv = vec2(position.x + .5, h); vSeed = s; vec4 mv = viewMatrix * vec4(p, 1.); vA = aU.x * smoothstep(.15, .7, -mv.z);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; uniform float time; uniform vec3 sunC, skyC, gndC; varying vec2 vUv; varying float vA, vSeed;
      void main(){ float n = texture2D(map, fract(vec2(vUv.x * .35 + vSeed, vUv.y * 1.3 - time * .22)) * .5).r;
        float x = vUv.x - .5 + (n - .5) * .6 * vUv.y;
        float core = exp(-x * x * 30.) * .8 + exp(-pow(x - .18 * sin(vUv.y * 9. - time * 2. + vSeed), 2.) * 90.) * .5;
        float a = vA * 1.7 * core * smoothstep(0., .06, vUv.y) * pow(1. - vUv.y, 1.1) * smoothstep(0., .1, vUv.x) * smoothstep(1., .9, vUv.x) * (.45 + n);
        if (a < .004) discard;
        gl_FragColor = vec4((skyC + gndC) * .5 + sunC * .8 + .08, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a); }`,
  }));
  threads.frustumCulled = false; threads.renderOrder = 7; threads.material.side = THREE.DoubleSide; threads.material.forceSinglePass = true;
  function setThreads(list) {   // [{x,y,z,h,a,seed}]
    const n = Math.min(TM, list.length);
    for (let i = 0; i < n; i++) { const s = list[i]; aT.array.set([s.x, s.y, s.z, s.h], i * 4); aU.array.set([s.a, s.seed], i * 2); }
    tg.instanceCount = n; threads.visible = n > 0; aT.needsUpdate = aU.needsUpdate = true;
  }

  // ---- bubbles in the water ----
  const BM = 96, B = [];
  const bubbles = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xdfeee8, roughness: .08, metalness: 0, transparent: true, opacity: .62, depthWrite: false, emissive: 0x2a3430 }), BM);
  bubbles.count = 0; bubbles.visible = false; bubbles.frustumCulled = false; bubbles.renderOrder = 3;
  const M = new THREE.Matrix4();
  // from the foot of the pipe in the water up to the surface
  function bubble(x, y, z, top) { if (B.length >= BM) return; const a = Math.random() * 6.3; B.push({ x: x + Math.cos(a) * .008, y, z: z + Math.sin(a) * .008, vx: Math.cos(a) * .05, vz: Math.sin(a) * .05, v: .09 + Math.random() * .09, r: .0025 + Math.random() * .0045, top, ph: Math.random() * 9 }); }
  function updateBubbles(dt, t) {
    for (let i = B.length; i--;) {
      const b = B[i]; b.y += b.v * dt; b.x += (b.vx + Math.sin(t * 19 + b.ph) * .02) * dt; b.z += (b.vz + Math.cos(t * 17 + b.ph) * .02) * dt; b.vx *= Math.exp(-2 * dt); b.vz *= Math.exp(-2 * dt);
      if (b.y > b.top - b.r * .5) B.splice(i, 1);
    }
    B.forEach((b, i) => { M.makeScale(b.r, b.r * .9, b.r); M.setPosition(b.x, b.y, b.z); bubbles.setMatrixAt(i, M); });
    bubbles.count = B.length; bubbles.visible = B.length > 0; if (B.length) bubbles.instanceMatrix.needsUpdate = true;
  }

  return {
    meshes: [puffs, threads, bubbles], exhale, addHaze, setThreads, bubble,
    get alive() { return P.length; },
    update(dt, t, camera, night, hazeOn) {
      uni.time.value = t; setLight(night);
      camera.updateMatrixWorld(); uni.sunV.value.copy(sunW).transformDirection(camera.matrixWorldInverse); uni.upV.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
      updatePuffs(dt, t, camera, night, hazeOn); updateBubbles(dt, t);
    },
  };
}
